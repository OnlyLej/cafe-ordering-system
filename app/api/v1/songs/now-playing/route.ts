// app/api/v1/songs/now-playing/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { error, handle } from "@/lib/api";
import { now } from "@/lib/server-utils";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSettings, LIVE_STATUSES } from "@/lib/songs";
import { parsePlaylistId } from "@/lib/playlist";
import { currentlyPlaying, startPlaylist, startTrack } from "@/lib/spotify";

export const dynamic = "force-dynamic";

type Payload = { enabled: boolean; playing: boolean; trackId?: string; title?: string; artist?: string; albumArt?: string; progressMs?: number; durationMs?: number; requestedBy?: string };
type State = { trackId?: string; requestId?: string | null; requestedBy?: string | null };

const TTL = 5000;
let cache: { at: number; data: Payload } | null = null;
// Kept in memory only, so polling never costs a Firestore write.
let last: { trackId: string; progressMs: number; durationMs: number } | null = null;
let lastFill = 0;

const retire = (requestId?: string | null) => requestId
  ? adminDb.collection("songRequests").doc(requestId).update({ status: "played", playedAt: now() }).catch(() => {})
  : Promise.resolve();

/**
 * Nothing is playing: start the first waiting request, otherwise the auto-fill playlist.
 * Does nothing when staff paused the music on purpose, and tries at most every 30 seconds.
 */
async function keepMusicGoing() {
  if (Date.now() - lastFill < 30_000) return;
  lastFill = Date.now();
  try {
    const player = (await adminDb.collection("songSettings").doc("player").get()).data();
    if (player?.pausedByStaff) return;
    const waiting = await adminDb.collection("songRequests").where("status", "in", LIVE_STATUSES).limit(20).get();
    const first = waiting.docs.map(d => d.data()).sort((a, b) => Number(a.createdAt?.toMillis?.() ?? 0) - Number(b.createdAt?.toMillis?.() ?? 0))[0];
    if (first?.trackId) { await startTrack(String(first.trackId)); return; }
    const settings = await getSettings();
    const playlist = settings.autoFill ? parsePlaylistId(settings.autoFillPlaylist) : null;
    if (playlist) await startPlaylist(playlist);
  } catch (e) { console.error("Auto-fill", e instanceof Error ? e.message : e); }
}

/** Public. Shows what the cafe speaker is playing and retires queued songs by itself when they finish. */
export const GET = handle(async (request: Request) => {
  if (cache && Date.now() - cache.at < TTL) {
    const d = cache.data;
    const age = Date.now() - cache.at;
    const progressMs = d.playing && d.progressMs !== undefined ? Math.min(d.durationMs ?? Infinity, d.progressMs + age) : d.progressMs;
    return Response.json({ data: { ...d, progressMs } });
  }
  if (!(await rateLimit(`np:${clientIp(request)}`, 90, 60_000))) return error("RATE_LIMITED", "Slow down a little", 429);
  const done = (data: Payload) => { cache = { at: Date.now(), data }; return Response.json({ data }); };

  let cp;
  try { cp = await currentlyPlaying(); } catch { return done({ enabled: true, playing: false }); }

  const stateRef = adminDb.collection("songSettings").doc("nowPlaying");
  const state = (await stateRef.get()).data() as State | undefined;

  // Nothing active: if the last song was near its end it finished, so retire it.
  if (!cp) {
    if (state?.trackId) {
      const finished = !last || last.trackId !== state.trackId || last.progressMs >= last.durationMs * 0.8;
      if (finished) await retire(state.requestId);
      await stateRef.delete();
    }
    last = null;
    await keepMusicGoing();
    return done({ enabled: true, playing: false });
  }

  const { item, isPlaying, progressMs } = cp;

  // Song ended and the player stopped back at the start of the same track.
  if (last && last.trackId === item.id && !isPlaying && progressMs < 5000 && last.progressMs >= last.durationMs * 0.9) {
    await retire(state?.requestId);
    await stateRef.delete();
    last = null;
    await keepMusicGoing();
    return done({ enabled: true, playing: false });
  }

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

  last = { trackId: item.id, progressMs, durationMs: item.duration_ms };

  // Paused songs only show if they came from the queue.
  if (!isPlaying && !requestId) return done({ enabled: true, playing: false });

  return done({
    enabled: true, playing: isPlaying, trackId: item.id, title: item.name,
    artist: item.artists.map(a => a.name).join(", "), albumArt: item.album.images?.[0]?.url,
    progressMs, durationMs: item.duration_ms, requestedBy: requestedBy ?? undefined,
  });
});
