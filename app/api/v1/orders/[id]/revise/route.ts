// app/api/v1/orders/[id]/revise/route.ts
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse } from "@/lib/api";
import { now } from "@/lib/server-utils";
import { getGeneral } from "@/lib/settings";
import { priceOrder } from "@/lib/pricing";
import { computePoints, normalizeProgram } from "@/lib/loyalty";
import { staffName } from "@/lib/staff";
import { addDrawerEntry, openShiftFor } from "@/lib/drawer";
import { refreshMenu } from "@/lib/menu-cache";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  /** New quantity for existing lines, by position. 0 removes a line. A quantity can only go down; use `add` for more. */
  lines: z.array(z.object({ index: z.number().int().min(0).max(200), quantity: z.number().int().min(0).max(50) })).max(200).default([]),
  add: z.array(z.object({ itemId: z.string().min(1), quantity: z.number().int().min(1).max(50) })).max(60).default([]),
  reason: z.string().trim().min(3).max(120),
  /** Cash handed over when the change makes the order cost more. */
  tendered: z.number().min(0).optional(),
  restock: z.boolean().default(true),
});
type Line = { itemId?: string; name: string; price: number; quantity: number; options?: string[] };

/**
 * Refunds and edits of a PAID order. Lower a quantity or remove a line to refund the difference in cash; add items to
 * collect more. A full refund (everything removed) cancels the order. Loyalty points, stock and the cash drawer follow,
 * and every change is kept in the order's `revisions`.
 */
export const POST = handle(async (request: Request, { params }: Ctx) => {
  const staff = await requireUser(request, ["staff", "admin"]);
  const general = await getGeneral();
  if (staff.role !== "admin" && !general.pos.staffCanRefund) return error("REFUND_RESTRICTED", "Only the owner can refund or edit paid orders", 403);
  if (general.pos.requireShift && !(await openShiftFor(staff.uid))) return error("SHIFT_REQUIRED", "Clock in to a shift first", 409);
  const { id } = await params;
  const b = parse(body, await request.json().catch(() => ({})));
  const lines = b.lines ?? [], add = b.add ?? [];
  const ref = adminDb.collection("orders").doc(id);
  const who = staffName(staff);

  try {
    const out = await adminDb.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error("NOT_FOUND");
      const o = snap.data()!;
      if (o.paymentStatus !== "paid") throw new Error("NOT_PAID");
      if (o.status === "cancelled") throw new Error("CANCELLED");
      const old = (o.items ?? []) as Line[];
      const oldTotal = Number(o.totals?.total ?? 0);

      const next: Line[] = old.map(l => ({ ...l }));
      for (const c of lines) {
        if (!next[c.index]) throw new Error("BAD_LINE");
        if (c.quantity > old[c.index].quantity) throw new Error("MORE_NOT_ALLOWED");
        next[c.index].quantity = c.quantity;
      }
      const menu = await Promise.all(add.map(a => tx.get(adminDb.collection("menuItems").doc(a.itemId))));
      const added: { ref: FirebaseFirestore.DocumentReference; stock?: number; q: number }[] = [];
      menu.forEach((m, i) => {
        if (!m.exists) throw new Error("ITEM_NOT_FOUND");
        const d = m.data()!;
        const q = add[i].quantity;
        if (d.available === false || d.stock === 0 || (typeof d.stock === "number" && d.stock < q)) throw new Error(`ITEM_UNAVAILABLE:${d.name}`);
        next.push({ itemId: m.id, name: String(d.name), price: Number(d.price), quantity: q, options: [] });
        added.push({ ref: m.ref, stock: typeof d.stock === "number" ? d.stock : undefined, q });
      });
      const restock: { ref: FirebaseFirestore.DocumentReference; by: number }[] = [];
      if (b.restock) for (let i = 0; i < old.length; i++) {
        const gone = old[i].quantity - next[i].quantity;
        if (gone > 0 && old[i].itemId) restock.push({ ref: adminDb.collection("menuItems").doc(old[i].itemId!), by: gone });
      }
      const restockSnaps = await Promise.all(restock.map(r => tx.get(r.ref)));

      const kept = next.filter(l => l.quantity > 0);
      const full = kept.length === 0;
      const totals = full ? { subtotal: 0, discount: 0, service: 0, tax: 0, total: 0 } : priceOrder(kept, { taxPercent: o.rates?.tax ?? general.pos.taxPercent, servicePercent: o.rates?.service ?? 0, discount: o.discount ?? null, maxDiscountPercent: general.pos.maxDiscountPercent });
      const delta = Math.round((totals.total - oldTotal) * 100) / 100;
      if (delta === 0 && !full) throw new Error("NO_CHANGE");
      const tendered = b.tendered ?? 0;
      if (delta > 0 && tendered < delta) throw new Error("EXTRA_CASH_REQUIRED");

      let pointsDelta = 0;
      let userRef: FirebaseFirestore.DocumentReference | null = null, balance = 0;
      if (o.uid && Number(o.pointsEarned ?? 0) > 0) {
        const [prog, gen] = await Promise.all([tx.get(adminDb.collection("settings").doc("loyalty")), tx.get(adminDb.collection("settings").doc("general"))]);
        const paidAt = (o.paidAt as { toDate?: () => Date } | undefined)?.toDate?.() ?? new Date();
        const newPoints = full ? 0 : computePoints(totals.total, normalizeProgram(prog.data(), gen.data()?.pointsPerPeso), paidAt);
        pointsDelta = newPoints - Number(o.pointsEarned);
        if (pointsDelta !== 0) { userRef = adminDb.collection("users").doc(String(o.uid)); balance = Math.max(0, Number((await tx.get(userRef)).data()?.points ?? 0) + pointsDelta); }
      }

      restock.forEach((r, i) => { if (typeof restockSnaps[i].data()?.stock === "number") tx.update(r.ref, { stock: FieldValue.increment(r.by) }); });
      for (const a of added) if (a.stock !== undefined) tx.update(a.ref, { stock: a.stock - a.q });
      if (userRef) {
        tx.set(userRef, { points: balance }, { merge: true });
        tx.set(adminDb.collection("loyaltyTransactions").doc(), { uid: o.uid, orderId: id, type: pointsDelta < 0 ? "refund" : "adjust", points: pointsDelta, balanceAfter: balance, staffId: staff.uid, createdAt: now() });
      }
      const revision = { at: Date.now(), by: who, byId: staff.uid, reason: b.reason, before: oldTotal, after: totals.total, delta };
      const newPts = Number(o.pointsEarned ?? 0) + pointsDelta;
      tx.update(ref, {
        items: kept, totals, revisions: FieldValue.arrayUnion(revision), updatedBy: staff.uid,
        ...(delta < 0 ? { refundedTotal: FieldValue.increment(-delta) } : {}),
        pointsEarned: newPts, pointsAwarded: newPts > 0,
        ...(full ? { status: "cancelled", paymentStatus: "refunded", cancelledAt: now(), voidReason: b.reason } : {}),
      });
      tx.set(adminDb.collection("auditLogs").doc(), { action: full ? "order.refund" : "order.revise", actorId: staff.uid, targetId: id, createdAt: now() });
      return { total: totals.total, delta, full, change: delta > 0 ? Math.round((tendered - delta) * 100) / 100 : 0, refund: delta < 0 ? -delta : 0, pointsDelta };
    });
    if (out.refund > 0) await addDrawerEntry({ staffId: staff.uid, staffName: who, type: "refund", amount: out.refund, orderId: id, reason: b.reason });
    if (out.delta > 0) await addDrawerEntry({ staffId: staff.uid, staffName: who, type: "extra", amount: out.delta, orderId: id, reason: b.reason });
    refreshMenu();
    return Response.json({ data: out });
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    const map: Record<string, [string, string, number]> = {
      NOT_FOUND: ["NOT_FOUND", "Order not found", 404], NOT_PAID: ["NOT_PAID", "Only paid orders can be refunded or edited here. Unpaid orders can be voided or changed at the POS.", 409],
      CANCELLED: ["ORDER_CANCELLED", "This order is already cancelled or refunded", 409], BAD_LINE: ["INVALID_REQUEST", "That line is not on the order", 400],
      MORE_NOT_ALLOWED: ["INVALID_REQUEST", "Quantities can only go down. Add extra items instead.", 400], ITEM_NOT_FOUND: ["ITEM_NOT_FOUND", "An item no longer exists", 409],
      NO_CHANGE: ["NO_CHANGE", "Nothing was changed", 400], EXTRA_CASH_REQUIRED: ["EXTRA_CASH_REQUIRED", "Collect the extra cash first", 409],
    };
    if (map[m]) return error(map[m][0], map[m][1], map[m][2]);
    if (m.startsWith("ITEM_UNAVAILABLE")) return error("ITEM_UNAVAILABLE", `${m.slice(17) || "An item"} is sold out`, 409);
    throw e;
  }
});
