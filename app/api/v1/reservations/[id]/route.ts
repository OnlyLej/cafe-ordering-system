import { adminDb } from "@/lib/firebase-admin";
import { requireUser, isStaff } from "@/lib/auth";
import { error, handle } from "@/lib/api";
import { now } from "@/lib/server-utils";

type Ctx = { params: Promise<{ id: string }> };

/** Cancels a reservation that has not been started yet. Owners and staff only. */
export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  const user = await requireUser(request);
  const { id } = await params;
  const ref = adminDb.collection("reservations").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return error("NOT_FOUND", "Reservation not found", 404);
  const data = snap.data()!;
  if (data.uid !== user.uid && !isStaff(user.role)) return error("FORBIDDEN", "That is not your reservation", 403);
  if (!["pending", "confirmed"].includes(String(data.status))) return error("INVALID_STATUS", "This reservation can no longer be cancelled", 409);
  await ref.update({ status: "cancelled", cancelledAt: now() });
  return Response.json({ data: { cancelled: true } });
});
