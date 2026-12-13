// app/api/v1/payments/cash/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle } from "@/lib/api";
import { now } from "@/lib/server-utils";
import { computePoints, normalizeProgram } from "@/lib/loyalty";
import { getGeneral } from "@/lib/settings";
import { staffName } from "@/lib/staff";
import { addDrawerEntry, openShiftFor } from "@/lib/drawer";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makeCode = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ALPHABET[b % ALPHABET.length]).join("");

/** Marks a cash order paid and awards points exactly once, inside a Firestore transaction. */
export const POST = handle(async (request: Request) => {
  const staff = await requireUser(request, ["staff", "admin"]);
  const body = await request.json().catch(() => ({})) as { orderId?: string; tendered?: number; tip?: number };
  if (!body.orderId || typeof body.tendered !== "number" || !Number.isFinite(body.tendered) || body.tendered < 0) return error("INVALID_REQUEST", "orderId and tendered are required");
  const tendered = body.tendered;
  const tip = (await getGeneral()).pos.tips && typeof body.tip === "number" && Number.isFinite(body.tip) && body.tip > 0 ? Math.min(100000, Math.round(body.tip * 100) / 100) : 0;
  if ((await getGeneral()).pos.requireShift && !(await openShiftFor(staff.uid))) return error("SHIFT_REQUIRED", "Clock in to a shift before taking payment", 409);
  const orderRef = adminDb.collection("orders").doc(body.orderId);
  try {
    const result = await adminDb.runTransaction(async tx => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) throw new Error("NOT_FOUND");
      const order = orderSnap.data()!;
      const total = Number(order.totals?.total ?? 0);
      if (order.status === "cancelled") throw new Error("CANCELLED");
      if (order.paymentStatus === "paid") return { total, tendered: Number(order.tendered ?? total), change: Number(order.change ?? 0), points: 0, tip: Number(order.tip ?? 0), feedbackCode: (order.feedbackCode as string | undefined) ?? "", alreadyPaid: true };
      if (tendered < total + tip) throw new Error("INSUFFICIENT_CASH");
      const change = Math.round((tendered - total - tip) * 100) / 100;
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
      const feedbackCode = makeCode(8);
      tx.update(orderRef, { paymentStatus: "paid", paidBy: staff.uid, paidByName: staffName(staff), paidAt: now(), tendered, change, tip, feedbackCode, pointsAwarded: points > 0, pointsEarned: points });
      return { total, tendered, change, points, tip, feedbackCode, alreadyPaid: false };
    });
    if (!result.alreadyPaid) await addDrawerEntry({ staffId: staff.uid, staffName: staffName(staff), type: "sale", amount: result.total, orderId: body.orderId });
    if (!result.alreadyPaid && result.tip > 0) await addDrawerEntry({ staffId: staff.uid, staffName: staffName(staff), type: "tip", amount: result.tip, orderId: body.orderId, reason: "Tip" });
    return Response.json({ data: { orderId: body.orderId, ...result } });
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") return error("NOT_FOUND", "Order not found", 404);
    if (e instanceof Error && e.message === "CANCELLED") return error("ORDER_CANCELLED", "This order was cancelled", 409);
    if (e instanceof Error && e.message === "INSUFFICIENT_CASH") return error("INSUFFICIENT_CASH", "Cash tendered is less than the total", 409);
    throw e;
  }
});
