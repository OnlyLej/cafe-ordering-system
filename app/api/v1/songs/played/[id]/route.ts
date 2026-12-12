import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

/** A staff device calls this when a track finishes or is skipped, so it leaves the queue for everyone. The record is deleted. */
export const POST = handle(async (request: Request, { params }: Ctx) => {
  await requireUser(request, ["staff", "admin"]);
  const { id } = await params;
  const ref = adminDb.collection("songRequests").doc(id);
  if (!(await ref.get()).exists) return error("NOT_FOUND", "Request not found", 404);
  await ref.delete();
  return Response.json({ data: { played: true } });
});
