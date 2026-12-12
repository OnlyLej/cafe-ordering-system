import { adminDb } from "@/lib/firebase-admin";
import { optionalUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { LIVE_STATUSES, publicSong, byCreated } from "@/lib/songs";
import { getGeneral } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** The public room queue, oldest request first. Pending requests never appear. `mine` marks the caller's own songs. */
export const GET = handle(async (request: Request) => {
  const general = await getGeneral();
  if (!general.features.songs) return Response.json({ data: [] });
  const user = await optionalUser(request);
  const snap = await adminDb.collection("songRequests").where("status", "in", LIVE_STATUSES).limit(100).get();
  const items = snap.docs.map(d => {
    const s = { ...publicSong(d.id, d.data()), mine: !!user && d.data().uid === user.uid };
    return general.features.showRequesterNames ? s : { ...s, requestedBy: undefined };
  }).sort(byCreated);
  return Response.json({ data: items });
});
