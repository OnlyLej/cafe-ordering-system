import { adminDb } from "@/lib/firebase-admin";
import { optionalUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { LIVE_STATUSES, publicSong, byCreated } from "@/lib/songs";

export const dynamic = "force-dynamic";

/** The public room queue, oldest request first. Pending, rejected, cancelled and played tracks never appear. `mine` marks the caller's own songs. */
export const GET = handle(async (request: Request) => {
  const user = await optionalUser(request);
  const snap = await adminDb.collection("songRequests").where("status", "in", LIVE_STATUSES).limit(100).get();
  const items = snap.docs.map(d => ({ ...publicSong(d.id, d.data()), mine: !!user && d.data().uid === user.uid })).sort(byCreated);
  return Response.json({ data: items });
});
