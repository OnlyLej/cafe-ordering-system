// app/api/v1/orders/[id]/route.ts
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse } from "@/lib/api";
import { now } from "@/lib/server-utils";
import { canTransition, FINISHED_STATUSES, normalizeStatus } from "@/lib/orders";
import { refreshMenu } from "@/lib/menu-cache";
import { getGeneral } from "@/lib/settings";
import { staffName } from "@/lib/staff";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({ status: z.enum(["preparing", "ready", "completed", "cancelled"]), reason: z.string().trim().max(80).optional() });

/**
 * Staff move an order through the kitchen: preparing, ready, completed. An unpaid order can be voided,
 * which puts any tracked stock back on the shelf.
 */
export const PATCH = handle(async (request: Request, { params }: Ctx) => {
  const staff = await requireUser(request, ["staff", "admin"]);
  const { id } = await params;
  const { status, reason } = parse(body, await request.json().catch(() => ({})));
  if (status === "cancelled" && !reason && (await getGeneral()).pos.voidReasonRequired) return error("REASON_REQUIRED", "Please give a short reason for voiding", 400);
  const ref = adminDb.collection("orders").doc(id);
  try {
    await adminDb.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error("NOT_FOUND");
      const order = snap.data()!;
      const from = normalizeStatus(String(order.status));
      if (!canTransition(from, status)) throw new Error("BAD_TRANSITION");
      if (status === "completed" && order.paymentStatus !== "paid") throw new Error("UNPAID");
      if (status === "cancelled" && order.paymentStatus === "paid") throw new Error("PAID");
      const stockLines = (order.stockLines ?? []) as { itemId: string; quantity: number }[];
      if (status === "cancelled") for (const l of stockLines) tx.update(adminDb.collection("menuItems").doc(l.itemId), { stock: FieldValue.increment(l.quantity) });
      tx.update(ref, { status, [`${status}At`]: now(), updatedBy: staff.uid, ...(status === "cancelled" && reason ? { voidReason: reason } : {}), ...(status === "preparing" && !order.baristaName ? { baristaId: staff.uid, baristaName: staffName(staff) } : {}) });
      tx.set(adminDb.collection("auditLogs").doc(), { action: `order.${status}`, actorId: staff.uid, targetId: id, createdAt: now() });
    });
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (m === "NOT_FOUND") return error("NOT_FOUND", "Order not found", 404);
    if (m === "BAD_TRANSITION") return error("INVALID_STATUS", "That order can't move to that step", 409);
    if (m === "UNPAID") return error("UNPAID", "Take payment before completing the order", 409);
    if (m === "PAID") return error("PAID", "A paid order can't be voided", 409);
    throw e;
  }
  refreshMenu();
  return Response.json({ data: { id, status } });
});

/** A customer removes one finished order from their own history. */
export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  const user = await requireUser(request);
  const { id } = await params;
  const ref = adminDb.collection("orders").doc(id);
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.uid !== user.uid) return error("NOT_FOUND", "Order not found", 404);
  if (!(FINISHED_STATUSES as readonly string[]).includes(normalizeStatus(String(snap.data()?.status)))) return error("ORDER_OPEN", "You can remove an order once it is finished", 409);
  await ref.update({ hiddenByCustomer: true });
  return Response.json({ data: { removed: true } });
});
