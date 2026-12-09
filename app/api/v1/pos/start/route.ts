import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error } from "@/lib/api";
import { now } from "@/lib/server-utils";

type CartLine = { itemId?: string; quantity?: number; options?: string[] };
/** Converts a reservation draft into one active order and snapshots current menu prices. */
export async function POST(request: Request) {
  const staff = await requireUser(request, ["staff", "admin"]);
  const body = await request.json() as { reservationId?: string };
  if (!body.reservationId) return error("INVALID_REQUEST", "reservationId is required");
  const reservationRef = adminDb.collection("reservations").doc(body.reservationId);
  try {
    const order = await adminDb.runTransaction(async tx => {
      const reservationSnap = await tx.get(reservationRef);
      if (!reservationSnap.exists) throw new Error("NOT_FOUND");
      const reservation = reservationSnap.data()!;
      if (!["pending", "confirmed", "arrived"].includes(String(reservation.status))) throw new Error("INVALID_STATUS");
      const existingQuery = adminDb.collection("orders").where("reservationId", "==", body.reservationId).where("status", "in", ["active", "preparing", "ready", "served"]);
      const existing = await tx.get(existingQuery);
      if (!existing.empty) return { id: existing.docs[0].id, ...existing.docs[0].data() };
      const input = Array.isArray(reservation.preOrderItems) ? reservation.preOrderItems as CartLine[] : [];
      const items = [] as { itemId: string; name: string; price: number; quantity: number; options: string[] }[];
      for (const line of input) {
        if (!line.itemId) throw new Error("INVALID_CART");
        const menuSnap = await tx.get(adminDb.collection("menuItems").doc(line.itemId));
        if (!menuSnap.exists) throw new Error("ITEM_NOT_FOUND");
        const menu = menuSnap.data()!;
        if (menu.visible === false || menu.available === false || menu.stock === 0) throw new Error("ITEM_UNAVAILABLE");
        items.push({ itemId: line.itemId, name: String(menu.name), price: Number(menu.price), quantity: Math.max(1, Number(line.quantity ?? 1)), options: Array.isArray(line.options) ? line.options : [] });
      }
      const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
      const settingsSnap = await tx.get(adminDb.collection("settings").doc("general"));
      const taxRate = Number(settingsSnap.data()?.taxRate ?? 0.12);
      const tax = Math.round(subtotal * taxRate * 100) / 100;
      const totals = { subtotal, tax, total: subtotal + tax };
      const orderRef = adminDb.collection("orders").doc();
      tx.update(reservationRef, { status: "arrived", codeUsedAt: now(), arrivedAt: now() });
      tx.set(orderRef, { reservationId: body.reservationId, uid: reservation.uid ?? null, source: "reservation", status: "active", paymentStatus: "unpaid", items, totals, startedBy: staff.uid, createdAt: now() });
      return { id: orderRef.id, reservationId: body.reservationId, uid: reservation.uid ?? null, source: "reservation", status: "active", paymentStatus: "unpaid", items, totals };
    });
    return Response.json({ data: order });
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") return error("NOT_FOUND", "Reservation not found", 404);
    if (e instanceof Error && e.message === "INVALID_STATUS") return error("INVALID_STATUS", "Reservation cannot be started", 409);
    if (e instanceof Error && e.message === "ITEM_NOT_FOUND") return error("ITEM_NOT_FOUND", "A pre-order item no longer exists", 409);
    if (e instanceof Error && e.message === "ITEM_UNAVAILABLE") return error("ITEM_UNAVAILABLE", "A pre-order item is no longer available", 409);
    if (e instanceof Error && e.message === "INVALID_CART") return error("INVALID_CART", "Pre-order lines must contain itemId values", 409);
    return error("SERVER_ERROR", "Could not start order", 500);
  }
}
