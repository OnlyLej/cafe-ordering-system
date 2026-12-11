import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle } from "@/lib/api";
import { now } from "@/lib/server-utils";

type Ctx = { params: Promise<{ id: string }> };

/** The room player (a staff device) calls this when a track finishes or is skipped, so it leaves the queue for everyone. */
export const POST = handle(async (request: Request, { params }: Ctx) => {
  await requireUser(request, ["staff", "admin"]);
  const { id } = await params;
  const ref = adminDb.collection("songRequests").doc(id);
  if (!(await ref.get()).exists) return error("NOT_FOUND", "Request not found", 404);
  await ref.update({ status: "played", playedAt: now() });
  return Response.json({ data: { played: true } });
});
