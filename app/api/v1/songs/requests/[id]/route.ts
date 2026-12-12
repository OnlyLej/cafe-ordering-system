import { adminDb } from "@/lib/firebase-admin";
import { requireUser, isStaff } from "@/lib/auth";
import { error, handle } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

/** People can cancel their own request; staff can cancel anyone's. A cancelled request is deleted, not kept. */
export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  const user = await requireUser(request);
  const { id } = await params;
  const ref = adminDb.collection("songRequests").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return error("NOT_FOUND", "Request not found", 404);
  if (snap.data()?.uid !== user.uid && !isStaff(user.role)) return error("FORBIDDEN", "You can only remove your own songs", 403);
  await ref.delete();
  return Response.json({ data: { cancelled: true } });
});
