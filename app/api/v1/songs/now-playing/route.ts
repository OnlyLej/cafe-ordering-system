// app/api/v1/songs/now-playing/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { error, handle } from "@/lib/api";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { LIVE_STATUSES } from "@/lib/songs";
import { currentlyPlaying } from "@/lib/spotify";
import { ensureMusic, isIdle, memo, retire, staffPausedNow, type NowPlayingPayload as Payload, type Playback } from "@/lib/music";
import { getGeneral } from "@/lib/settings";

export const dynamic = "force-dynamic";

type State = { trackId?: string; requestId?: string | null; requestedBy?: string | null; startedAt?: number };
const TTL = 5000;
const STARTING_MS = 12_000;

/**
 * Public. Shows what the cafe speaker is playing. It also does the housekeeping that keeps the room going:
 * finished requests are deleted, and when the speaker goes idle the next request (or the auto-fill playlist) is started.
 */
export const GET = handle(async (request: Request) => {
  const general = await getGeneral();
  if (!general.features.songs) return Response.json({ data: { enabled: false, playing: false } satisfies Payload });

  const cached = memo.cache;
  if (cached && Date.now() - cached.at < TTL) {
    const d = cached.data, age = Date.now() - cached.at;
    const progressMs = d.playing && d.progressMs !== undefined ? Math.min(d.durationMs ?? Infinity, d.progressMs + age) : d.progressMs;
    return Response.json({ data: { ...d, progressMs } });
  }
  if (!(await rateLimit(`np:${clientIp(request)}`, 90, 60_000))) return error("RATE_LIMITED", "Slow down a little", 429);
  const done = (data: Payload) => { memo.cache = { at: Date.now(), data }; return Response.json({ data }); };

  let cp: Playback;
  try { cp = await currentlyPlaying(); } catch { return done({ enabled: true, playing: false }); }

  const stateRef = adminDb.collection("songSettings").doc("nowPlaying");
  const state = (await stateRef.get()).data() as State | undefined;

  // A song was just started by us and Spotify has not caught up yet: change nothing.
  if (state?.startedAt && Date.now() - state.startedAt < STARTING_MS && (!cp || cp.item.id !== state.trackId)) return done({ enabled: true, playing: false });

  const idle = isIdle(cp) && !(await staffPausedNow());

  if (idle) {
    // The request that was on has finished, so it leaves the database.
    if (state?.trackId && (!cp || cp.item.id === state.trackId)) { await retire(state.requestId); await stateRef.delete(); }
    await ensureMusic({ cp });
    return done({ enabled: true, playing: false });
  }
  if (!cp) return done({ enabled: true, playing: false });

  const { item, isPlaying, progressMs } = cp;
  // The track changed, so the previous request is finished.
  if (state?.trackId && state.trackId !== item.id) await retire(state.requestId);

  let requestId = state?.trackId === item.id ? state.requestId : undefined;
  let requestedBy = state?.trackId === item.id ? state.requestedBy : undefined;
  if (state?.trackId !== item.id) {
    const snap = await adminDb.collection("songRequests").where("trackId", "==", item.id).limit(20).get();
    const hit = snap.docs.find(d => LIVE_STATUSES.includes(String(d.data().status)));
    requestId = hit?.id ?? null;
    requestedBy = (hit?.data().requestedBy as string | undefined) ?? null;
    await stateRef.set({ trackId: item.id, requestId, requestedBy });
  }

  // A song someone paused is only shown when it came from the queue.
  if (!isPlaying && !requestId) return done({ enabled: true, playing: false });

  return done({
    enabled: true, playing: isPlaying, trackId: item.id, title: item.name,
    artist: item.artists.map(a => a.name).join(", "), albumArt: item.album.images?.[0]?.url,
    progressMs, durationMs: item.duration_ms, requestedBy: general.features.showRequesterNames ? requestedBy ?? undefined : undefined,
  });
});
