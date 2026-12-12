// components/lyrics-sync.tsx
"use client";

import { useEffect, useRef, useState } from "react";

type Track = { trackId?: string; title?: string; artist?: string; durationMs?: number };
type Clock = { progressMs: number; playing: boolean; at: number };

type AmLyricsEl = HTMLElement & { currentTime: number; paused: boolean; duration?: number };

/**
 * Word-by-word synced lyrics using the open-source <am-lyrics> web component (github.com/uimaxbai/apple-music-web-components,
 * npm: @uimaxbai/am-lyrics). We only feed it what Spotify says is playing: it fetches the lyrics, scrolls, highlights
 * each word and runs all the animation itself. The component's own source footer is left on, as its authors ask.
 */
export default function LyricsSync({ track, clock, className = "" }: { track: Track; clock: Clock; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const el = useRef<AmLyricsEl | null>(null);
  const clockRef = useRef(clock);
  const [ready, setReady] = useState(false);
  useEffect(() => { clockRef.current = clock; });

  // Load the component in the browser only.
  useEffect(() => {
    let live = true;
    void import("@uimaxbai/am-lyrics/am-lyrics.js").then(() => { if (live) setReady(true); }).catch(() => {});
    return () => { live = false; };
  }, []);

  // A fresh element per song, so the previous song's lyrics never linger.
  useEffect(() => {
    if (!ready || !host.current || !track.title) return;
    const node = document.createElement("am-lyrics") as AmLyricsEl;
    node.setAttribute("song-title", track.title);
    if (track.artist) node.setAttribute("song-artist", track.artist.split(",")[0].trim());
    if (track.durationMs) node.setAttribute("song-duration", String(track.durationMs));
    node.setAttribute("query", `${track.title} ${track.artist?.split(",")[0] ?? ""}`.trim());
    if (track.trackId) node.setAttribute("spotify-id", track.trackId);
    node.setAttribute("highlight-color", "#fb923c");
    node.setAttribute("font-family", "var(--font-sans), system-ui, sans-serif");
    node.setAttribute("autoscroll", "");
    node.currentTime = clockRef.current.progressMs;
    host.current.replaceChildren(node);
    el.current = node;
    return () => { node.remove(); el.current = null; };
  }, [ready, track.trackId, track.title, track.artist, track.durationMs]);

  // Keep the component's clock in step with the speaker.
  useEffect(() => {
    const t = setInterval(() => {
      const node = el.current; if (!node) return;
      const c = clockRef.current;
      const pos = c.progressMs + (c.playing ? Date.now() - c.at : 0);
      node.paused = !c.playing;
      node.currentTime = Math.min(track.durationMs ?? pos, Math.max(0, pos));
    }, 200);
    return () => clearInterval(t);
  }, [track.durationMs]);

  return <div ref={host} className={`lyrics-host ${className}`} role="region" aria-label="Song lyrics" />;
}
