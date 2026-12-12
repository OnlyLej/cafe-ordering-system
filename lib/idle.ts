// lib/idle.ts
import type { currentlyPlaying } from "./spotify";

export type Playback = Awaited<ReturnType<typeof currentlyPlaying>>;

/**
 * Idle means the speaker is not going to make sound by itself: nothing is loaded, or it stopped on a song that
 * has just finished (or never started). A song paused in the middle is NOT idle, because a person paused it.
 */
export function isIdle(cp: Playback) {
  if (!cp) return true;
  if (cp.isPlaying) return false;
  return cp.progressMs < 3000 || cp.progressMs >= cp.item.duration_ms - 3000;
}
