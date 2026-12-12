// app/api/v1/payments/cash/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle } from "@/lib/api";
import { now } from "@/lib/server-utils";
import { computePoints, normalizeProgram } from "@/lib/loyalty";

/** Marks a cash order paid and awards points exactly once, inside a Firestore transaction. */
export const POST = handle(async (request: Request) => {
  const staff = await requireUser(request, ["staff", "admin"]);
  const body = await request.json().catch(() => ({})) as { orderId?: string; tendered?: number };
  if (!body.orderId || typeof body.tendered !== "number" || !Number.isFinite(body.tendered) || body.tendered < 0) return error("INVALID_REQUEST", "orderId and tendered are required");
  const tendered = body.tendered;
  const orderRef = adminDb.collection("orders").doc(body.orderId);
  try {
    const result = await adminDb.runTransaction(async tx => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) throw new Error("NOT_FOUND");
      const order = orderSnap.data()!;
      const total = Number(order.totals?.total ?? 0);
      if (order.status === "cancelled") throw new Error("CANCELLED");
      if (order.paymentStatus === "paid") return { total, tendered: Number(order.tendered ?? total), change: Number(order.change ?? 0), points: 0, alreadyPaid: true };
      if (tendered < total) throw new Error("INSUFFICIENT_CASH");
      const change = Math.round((tendered - total) * 100) / 100;
      let points = 0;
      let userRef = null as FirebaseFirestore.DocumentReference | null;
      let balance = 0;
      if (order.uid) {
        const [programSnap, generalSnap] = await Promise.all([tx.get(adminDb.collection("settings").doc("loyalty")), tx.get(adminDb.collection("settings").doc("general"))]);
        points = computePoints(total, normalizeProgram(programSnap.data(), generalSnap.data()?.pointsPerPeso));
        if (points > 0) { userRef = adminDb.collection("users").doc(String(order.uid)); balance = Number((await tx.get(userRef)).data()?.points ?? 0) + points; }
      }
      if (userRef) {
        tx.set(userRef, { points: balance }, { merge: true });
        tx.set(adminDb.collection("loyaltyTransactions").doc(), { uid: order.uid, orderId: body.orderId, type: "earn", points, balanceAfter: balance, staffId: staff.uid, createdAt: now() });
      }
      tx.update(orderRef, { paymentStatus: "paid", paidBy: staff.uid, paidAt: now(), tendered, change, pointsAwarded: points > 0, pointsEarned: points });
      return { total, tendered, change, points, alreadyPaid: false };
    });
    return Response.json({ data: { orderId: body.orderId, ...result } });
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") return error("NOT_FOUND", "Order not found", 404);
    if (e instanceof Error && e.message === "CANCELLED") return error("ORDER_CANCELLED", "This order was cancelled", 409);
    if (e instanceof Error && e.message === "INSUFFICIENT_CASH") return error("INSUFFICIENT_CASH", "Cash tendered is less than the total", 409);
    throw e;
  }
});
