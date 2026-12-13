// app/api/v1/songs/requests/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse } from "@/lib/api";
import { songRequestSchema } from "@/lib/validation";
import { now } from "@/lib/server-utils";
import { getSettings, WAITING_STATUSES, LIVE_STATUSES } from "@/lib/songs";
import { rateLimit } from "@/lib/rate-limit";
import { playOrQueue } from "@/lib/music";
import { verifyTurnstile } from "@/lib/turnstile";
import { getGeneral } from "@/lib/settings";

const body = songRequestSchema.partial({ orderId: true });

export const POST = handle(async (request: Request) => {
  const general = await getGeneral();
  if (!general.features.songs) return error("SONGS_OFF", "Song requests are switched off right now.", 403);
  const user = await requireUser(request);
  if (!(await rateLimit(`song:${user.uid}`, 20, 60_000))) return error("RATE_LIMITED", "Slow down a little", 429);
  const raw = await request.json().catch(() => ({})) as Record<string, unknown>;
  if (process.env.TURNSTILE_SECRET_KEY) {
    const token = typeof raw.turnstileToken === "string" ? raw.turnstileToken : "";
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    if (!(await verifyTurnstile(token, ip))) return error("CAPTCHA_FAILED", "Please complete the captcha", 400);
  }
  delete raw.turnstileToken;
  const b = parse(body, raw);
  const settings = await getSettings();

  if (!general.features.explicitSongs && b.explicit) return error("SONG_EXPLICIT", "Explicit songs are not allowed here", 403);
  const haystack = `${b.trackId} ${b.title} ${b.artist ?? ""}`.toLowerCase();
  if (settings.blocklist.some(entry => entry.trim() && haystack.includes(entry.trim().toLowerCase()))) return error("SONG_BLOCKED", "That track is not allowed in this cafe", 403);
  if (settings.limits.maxSongLengthMs && (b.durationMs ?? 0) > settings.limits.maxSongLengthMs) return error("SONG_TOO_LONG", "That track is too long", 413);

  const waiting = await adminDb.collection("songRequests").where("uid", "==", user.uid).limit(100).get();
  const mine = waiting.docs.filter(d => WAITING_STATUSES.includes(String(d.data().status)));
  if (mine.length >= settings.limits.maxRequestsPerOrder) return error("REQUEST_LIMIT", `You can have ${settings.limits.maxRequestsPerOrder} songs waiting at a time`, 429);

  const dupes = await adminDb.collection("songRequests").where("trackId", "==", b.trackId).limit(20).get();
  if (dupes.docs.some(d => [...LIVE_STATUSES, "pending"].includes(String(d.data().status)))) return error("ALREADY_QUEUED", "That song is already in the queue", 409);

  // Explicit songs can be held for a staff decision even when everything else plays automatically.
  const holdExplicit = Boolean(b.explicit) && general.features.explicitApproval;
  const auto = settings.moderationMode !== "manual" && !holdExplicit;
  const requestedBy = (user as { name?: string }).name?.split(" ")[0] ?? "Guest";
  const ref = adminDb.collection("songRequests").doc();
  const { orderId: _o, ...rest } = b;
  await ref.set({ ...rest, uid: user.uid, requestedBy, status: auto ? "autoqueued" : "pending", autoQueued: auto, createdAt: now() });
  if (auto && b.provider === "spotify") {
    try {
      // Starts right away when the speaker is idle, so the new song never waits behind a stale last track.
      const how = await playOrQueue(b.trackId, { requestId: ref.id, requestedBy });
      return Response.json({ data: { id: ref.id, status: "autoqueued", playback: how } }, { status: 201 });
    } catch (e) {
      console.error("Spotify queue", e);
      await ref.update({ status: "pending", autoQueued: false });
      return Response.json({ data: { id: ref.id, status: "pending" } }, { status: 201 });
    }
  }
  return Response.json({ data: { id: ref.id, status: auto ? "autoqueued" : "pending" } }, { status: 201 });
});
