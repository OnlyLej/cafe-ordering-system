// app/api/v1/admin/songs/queue/[id]/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse } from "@/lib/api";
import { songStatusSchema } from "@/lib/validation";
import { now } from "@/lib/server-utils";
import { playOrQueue } from "@/lib/music";

type Ctx = { params: Promise<{ id: string }> };

/** Approve a request, or remove it. Rejected, cancelled and played requests are deleted rather than kept. */
export const PATCH = handle(async (request: Request, { params }: Ctx) => {
  const staff = await requireUser(request, ["staff", "admin"]);
  const { id } = await params;
  const { status } = parse(songStatusSchema, await request.json().catch(() => ({})));
  const ref = adminDb.collection("songRequests").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return error("NOT_FOUND", "Request not found", 404);
  const d = snap.data()!;
  if (status === "rejected" || status === "cancelled" || status === "played") {
    await ref.delete();
    return Response.json({ data: { id, status, removed: true } });
  }
  if (status === "approved" && d.provider === "spotify") {
    try { await playOrQueue(String(d.trackId), { requestId: id, requestedBy: (d.requestedBy as string | undefined) ?? null }); }
    catch { return error("SPOTIFY_FAILED", "Couldn't queue on Spotify. Check the device is on and Spotify is connected.", 502); }
  }
  await ref.update({ status, decidedBy: staff.uid, decidedAt: now() });
  return Response.json({ data: { id, status } });
});
