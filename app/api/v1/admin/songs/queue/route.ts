import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { getSettings, publicSong, byCreated, LIVE_STATUSES } from "@/lib/songs";

export const dynamic = "force-dynamic";

/** Songs waiting for approval (manual mode) plus the live queue, so staff see everything in one call. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  const settings = await getSettings();
  const [pendingSnap, liveSnap] = await Promise.all([
    adminDb.collection("songRequests").where("status", "==", "pending").limit(100).get(),
    adminDb.collection("songRequests").where("status", "in", LIVE_STATUSES).limit(100).get(),
  ]);
  return Response.json({ data: {
    moderationMode: settings.moderationMode,
    pending: pendingSnap.docs.map(d => publicSong(d.id, d.data())).sort(byCreated),
    live: liveSnap.docs.map(d => publicSong(d.id, d.data())).sort(byCreated),
  } });
});
