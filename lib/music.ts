// lib/music.ts
/**
 * Everything that decides what the cafe speaker plays next.
 *
 * - `playOrQueue` is used when a song is requested. If the speaker is idle (nothing playing, or the last
 *   song just finished and Spotify is parked on it) the new song is started straight away instead of being
 *   added behind the stale track. Otherwise it joins Spotify's queue.
 * - `ensureMusic` keeps the room from going silent: it starts the first waiting request, or the auto-fill playlist.
 */
import { adminDb } from "./firebase-admin";
import { currentlyPlaying, queueTrack, startPlaylist, startTrack } from "./spotify";
import { getSettings, LIVE_STATUSES } from "./songs";
import { parsePlaylistId } from "./playlist";
import { getGeneral } from "./settings";
import { isIdle, type Playback } from "./idle";
export { isIdle };
export type { Playback };

export type NowPlayingPayload = { enabled: boolean; playing: boolean; trackId?: string; title?: string; artist?: string; albumArt?: string; progressMs?: number; durationMs?: number; requestedBy?: string };

/** In-memory only, so polling never costs a Firestore write. Shared by every route that touches playback. */
export const memo: { cache: { at: number; data: NowPlayingPayload } | null; lastEnsure: number } = { cache: null, lastEnsure: 0 };
export const clearNowPlayingCache = () => { memo.cache = null; };

const STAFF_PAUSE_MS = 6 * 3600_000;
const START_GRACE_MS = 12_000;
const ENSURE_EVERY_MS = 20_000;

const stateRef = () => adminDb.collection("songSettings").doc("nowPlaying");
const playerRef = () => adminDb.collection("songSettings").doc("player");

/** Staff pressed pause on purpose. The flag expires so a forgotten pause never silences the cafe the next day. */
export async function staffPausedNow() {
  const p = (await playerRef().get()).data();
  return Boolean(p?.pausedByStaff) && Date.now() - Number(p?.at ?? 0) < STAFF_PAUSE_MS;
}

export async function markStarted(trackId: string, requestId: string | null, requestedBy: string | null) {
  await stateRef().set({ trackId, requestId, requestedBy, startedAt: Date.now() });
  clearNowPlayingCache();
}

/** Starts the song now if the speaker is idle, otherwise adds it to Spotify's queue. */
export async function playOrQueue(trackId: string, who: { requestId: string; requestedBy: string | null }): Promise<"started" | "queued"> {
  let cp: Playback = null;
  let known = true;
  try { cp = await currentlyPlaying(); }
  catch (e) { if (e instanceof Error && e.message === "SPOTIFY_NOT_CONNECTED") throw e; known = false; }
  const paused = await staffPausedNow();
  if (known && !paused && isIdle(cp)) {
    await startTrack(trackId);
    await markStarted(trackId, who.requestId, who.requestedBy);
    return "started";
  }
  await queueTrack(trackId);
  return "queued";
}

const noteResult = (error: string | null) => playerRef().set({ lastError: error, lastErrorAt: Date.now() }, { merge: true }).catch(() => {});

/** Removes a finished request. Finished songs are not kept in Firestore. */
export const retire = (requestId?: string | null) => requestId ? adminDb.collection("songRequests").doc(requestId).delete().catch(() => {}) : Promise.resolve();

/**
 * Called whenever the speaker looks idle. Starts the first waiting request, otherwise the auto-fill playlist.
 * Does nothing while staff have paused on purpose, and tries at most every 20 seconds.
 */
export async function ensureMusic(known?: { cp: Playback }) {
  if (Date.now() - memo.lastEnsure < ENSURE_EVERY_MS) return "throttled" as const;
  try {
    if (!(await getGeneral()).features.songs) return "off" as const;
    if (await staffPausedNow()) return "paused" as const;
    const state = (await stateRef().get()).data();
    if (state?.startedAt && Date.now() - Number(state.startedAt) < START_GRACE_MS) return "starting" as const;
    const cp = known ? known.cp : await currentlyPlaying();
    if (!isIdle(cp)) return "playing" as const;

    memo.lastEnsure = Date.now();
    const waiting = await adminDb.collection("songRequests").where("status", "in", LIVE_STATUSES).limit(50).get();
    const first = waiting.docs.map(d => ({ id: d.id, ...d.data() } as Record<string, unknown> & { id: string }))
      .filter(r => r.provider !== "youtube" && r.trackId)
      .sort((a, b) => Number((a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0) - Number((b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0))[0];
    if (first) {
      await startTrack(String(first.trackId));
      await markStarted(String(first.trackId), first.id, (first.requestedBy as string | undefined) ?? null);
      await noteResult(null);
      return "started-request" as const;
    }
    const settings = await getSettings();
    const playlist = settings.autoFill ? parsePlaylistId(settings.autoFillPlaylist) : null;
    if (!playlist) return "nothing-to-play" as const;
    await startPlaylist(playlist);
    clearNowPlayingCache();
    await noteResult(null);
    return "started-playlist" as const;
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    console.error("ensureMusic", m);
    await noteResult(m === "SPOTIFY_NO_DEVICE" ? "No active speaker. Open Spotify on the cafe device." : m === "SPOTIFY_NOT_CONNECTED" ? "Spotify is not connected." : `Spotify said no (${m}).`);
    return "error" as const;
  }
}
