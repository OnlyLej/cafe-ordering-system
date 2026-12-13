// app/api/v1/orders/[id]/adjust/route.ts
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse, plain } from "@/lib/api";
import { now } from "@/lib/server-utils";
import { getGeneral } from "@/lib/settings";
import { priceOrder } from "@/lib/pricing";
import { discountSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({ discount: discountSchema.nullish(), note: z.string().trim().max(140).optional(), label: z.string().trim().max(30).optional(), barista: z.object({ id: z.string().max(128), name: z.string().trim().max(40) }).nullish() });

/** Staff change the discount, note or table label of an order that has not been paid yet. Totals are recomputed on the server. */
export const PATCH = handle(async (request: Request, { params }: Ctx) => {
  const staff = await requireUser(request, ["staff", "admin"]);
  const { id } = await params;
  const b = parse(body, await request.json().catch(() => ({})));
  const general = await getGeneral();
  if (b.discount && !general.pos.discounts) return error("DISCOUNTS_OFF", "Discounts are switched off in settings", 409);
  const ref = adminDb.collection("orders").doc(id);
  try {
    const out = await adminDb.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error("NOT_FOUND");
      const o = snap.data()!;
      if (o.status === "cancelled") throw new Error("LOCKED");
      const baristaOnly = !("discount" in b) && b.note === undefined && b.label === undefined;
      if (o.paymentStatus === "paid" && !baristaOnly) throw new Error("LOCKED");
      const patch: Record<string, unknown> = { updatedBy: staff.uid };
      if ("barista" in b) { patch.baristaId = b.barista?.id ?? FieldValue.delete(); patch.baristaName = b.barista?.name ?? FieldValue.delete(); }
      let discount = o.discount ?? null;
      if ("discount" in b) { discount = b.discount ?? null; patch.discount = discount ?? FieldValue.delete(); }
      if (b.note !== undefined && general.pos.orderNotes) patch.note = b.note || FieldValue.delete();
      if (b.label !== undefined) patch.label = b.label || FieldValue.delete();
      const totals = priceOrder((o.items ?? []) as { price: number; quantity: number }[], { taxPercent: o.rates?.tax ?? general.pos.taxPercent, servicePercent: o.rates?.service ?? 0, discount, maxDiscountPercent: general.pos.maxDiscountPercent });
      patch.totals = totals;
      tx.update(ref, patch);
      tx.set(adminDb.collection("auditLogs").doc(), { action: "order.adjust", actorId: staff.uid, targetId: id, createdAt: now() });
      return { ...o, ...patch, id, totals, discount: discount ?? undefined };
    });
    const { stockLines: _s, startedBy: _b, updatedBy: _u, ...safe } = plain(out) as Record<string, unknown>;
    return Response.json({ data: safe });
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (m === "NOT_FOUND") return error("NOT_FOUND", "Order not found", 404);
    if (m === "LOCKED") return error("ORDER_LOCKED", "A paid or voided order can't be changed", 409);
    throw e;
  }
});
