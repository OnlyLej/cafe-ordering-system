// app/api/v1/pos/start/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, plain } from "@/lib/api";
import { now } from "@/lib/server-utils";
import { z } from "zod";
import { refreshMenu } from "@/lib/menu-cache";
import { findMember } from "@/lib/members";
import { getGeneral } from "@/lib/settings";
import { priceOrder, type Discount } from "@/lib/pricing";
import { discountSchema } from "@/lib/validation";
import { staffName } from "@/lib/staff";
import { bestPromo, type Promo } from "@/lib/promos";
import { manilaNow } from "@/lib/time";

const body = z.object({
  reservationId: z.string().optional(),
  walkin: z.boolean().optional(),
  /** A loyalty member ID read out by the customer. Points for this order go to that member. */
  memberCode: z.string().max(12).optional(),
  /** Extra lines staff add at the counter. They are priced from the live menu, never from the browser. */
  items: z.array(z.object({ itemId: z.string().min(1), quantity: z.number().int().min(1).max(50) })).max(60).default([]),
  discount: discountSchema.nullish(),
  /** A short note for the kitchen ("no ice", "birthday"). */
  note: z.string().trim().max(140).optional(),
  /** Where the order goes: "Table 4", "Takeaway", a customer's name. */
  label: z.string().trim().max(30).optional(),
  /** The barista who will make the order, picked from the staff on duty. */
  barista: z.object({ id: z.string().max(128), name: z.string().trim().max(40) }).optional(),
}).refine(v => v.reservationId || v.walkin, "reservationId or walkin is required");

type Line = { itemId: string; name: string; price: number; quantity: number; options: string[] };

/**
 * Starts an order from a reservation (pre-order lines + anything added at the counter) or a walk-in.
 * Prices are snapshotted from the current menu.
 */
export const POST = handle(async (request: Request) => {
  const staff = await requireUser(request, ["staff", "admin"]);
  const parsed = body.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return error("INVALID_REQUEST", parsed.error.issues[0]?.message ?? "Invalid request");
  const { reservationId, items: extra, memberCode } = parsed.data;
  const general = await getGeneral();
  const discount = general.pos.discounts ? parsed.data.discount ?? null : null;
  if (parsed.data.discount && !general.pos.discounts) return error("DISCOUNTS_OFF", "Discounts are switched off in settings", 409);
  const note = general.pos.orderNotes ? parsed.data.note || undefined : undefined;
  const label = parsed.data.label || undefined;
  const promos = general.pos.autoPromos ? (await adminDb.collection("promos").where("active", "==", true).limit(50).get()).docs.map(d => ({ id: d.id, ...d.data() }) as Promo) : [];
  const member = memberCode ? await findMember(memberCode) : null;
  if (memberCode && !member) return error("MEMBER_NOT_FOUND", "No member has that ID", 404);

  try {
    const order = await adminDb.runTransaction(async tx => {
      const reservationRef = reservationId ? adminDb.collection("reservations").doc(reservationId) : null;
      const reservation = reservationRef ? await tx.get(reservationRef) : null;
      if (reservationRef && !reservation?.exists) throw new Error("NOT_FOUND");
      if (reservation && !["pending", "confirmed", "arrived"].includes(String(reservation.data()?.status))) throw new Error("INVALID_STATUS");

      if (reservationId) {
        const existing = await tx.get(adminDb.collection("orders").where("reservationId", "==", reservationId));
        const active = existing.docs.find(d => ["active", "preparing", "ready", "served"].includes(String(d.data().status)) && d.data().paymentStatus !== "paid");
        if (active && !extra.length) return plain({ id: active.id, ...active.data() }) as Record<string, unknown>;
        if (active) throw new Error("ORDER_EXISTS");
      }

      const wanted = new Map<string, number>();
      const pre = (reservation?.data()?.preOrderItems ?? []) as { itemId: string; quantity: number }[];
      for (const l of [...pre, ...extra]) wanted.set(l.itemId, (wanted.get(l.itemId) ?? 0) + Math.max(1, Number(l.quantity ?? 1)));

      const lines: Line[] = [];
      const stockLines: { itemId: string; quantity: number }[] = [];
      const menuSnaps = await Promise.all([...wanted.keys()].map(id => tx.get(adminDb.collection("menuItems").doc(id))));
      for (const snap of menuSnaps) {
        if (!snap.exists) throw new Error("ITEM_NOT_FOUND");
        const menu = snap.data()!;
        const quantity = wanted.get(snap.id)!;
        if (menu.available === false || menu.stock === 0) throw new Error(`ITEM_UNAVAILABLE:${menu.name}`);
        if (typeof menu.stock === "number") {
          if (menu.stock < quantity) throw new Error(`ITEM_UNAVAILABLE:${menu.name} (only ${menu.stock} left)`);
          tx.update(snap.ref, { stock: menu.stock - quantity });
          stockLines.push({ itemId: snap.id, quantity });
        }
        lines.push({ itemId: snap.id, name: String(menu.name), price: Number(menu.price), quantity, options: [] });
      }
      if (!lines.length) throw new Error("EMPTY");
      const rates = { tax: general.pos.taxPercent, service: general.pos.serviceChargePercent };
      // No manual discount: apply the best running promo automatically.
      let applied: Discount | null = discount ?? null;
      if (!applied && general.pos.autoPromos) {
        const m = manilaNow();
        const sub = lines.reduce((s, l) => s + l.price * l.quantity, 0);
        const p = bestPromo(promos, m.toISOString().slice(0, 10), m.getUTCHours() * 60 + m.getUTCMinutes(), sub);
        if (p) applied = { type: p.type, value: p.value, reason: p.name, promoId: p.id };
      }
      const totals = priceOrder(lines, { taxPercent: rates.tax, servicePercent: rates.service, discount: applied, maxDiscountPercent: general.pos.maxDiscountPercent });
      const extras = { rates, ...(applied ? { discount: applied } : {}), ...(note ? { note } : {}), ...(label ? { label } : {}), cashierName: staffName(staff), ...(parsed.data.barista ? { baristaId: parsed.data.barista.id, baristaName: parsed.data.barista.name } : {}) };
      const orderRef = adminDb.collection("orders").doc();
      // A signed-in reservation already has an owner. Otherwise the member the staff entered gets the points.
      const reservationUid = reservation?.data()?.uid ?? null;
      const uid = reservationUid ?? member?.uid ?? null;
      const linked = !reservationUid && member ? { memberCode: member.memberCode, linkedBy: "member-code" } : {};
      if (reservationRef) tx.update(reservationRef, { status: "arrived", codeUsedAt: now(), arrivedAt: now() });
      tx.set(orderRef, { reservationId: reservationId ?? null, uid, source: reservationId ? "reservation" : "walkin", status: "active", paymentStatus: "unpaid", items: lines, totals, stockLines, startedBy: staff.uid, createdAt: now(), ...linked, ...extras });
      return { id: orderRef.id, reservationId: reservationId ?? null, uid, ...linked, source: reservationId ? "reservation" : "walkin", status: "active", paymentStatus: "unpaid", items: lines, totals, ...extras };
    });
    refreshMenu();
    return Response.json({ data: order });
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (m === "NOT_FOUND") return error("NOT_FOUND", "Reservation not found", 404);
    if (m === "INVALID_STATUS") return error("INVALID_STATUS", "This reservation was cancelled or already completed", 409);
    if (m === "ORDER_EXISTS") return error("ORDER_EXISTS", "This table already has an open order. Take payment first.", 409);
    if (m === "ITEM_NOT_FOUND") return error("ITEM_NOT_FOUND", "An item no longer exists on the menu", 409);
    if (m === "EMPTY") return error("EMPTY_ORDER", "Add at least one item first", 400);
    if (m.startsWith("ITEM_UNAVAILABLE")) return error("ITEM_UNAVAILABLE", `${m.slice("ITEM_UNAVAILABLE:".length) || "An item"} is sold out`, 409);
    throw e;
  }
});
