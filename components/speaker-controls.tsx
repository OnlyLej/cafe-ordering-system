// components/speaker-controls.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./icon";
import { useAuth, useToast } from "./providers";

type Extra = { lastError?: string | null; pausedByStaff?: boolean };
type Player = ({ active: false } | { active: true; isPlaying: boolean; device: string; volume: number | null; canSetVolume: boolean }) & Extra;

/** Staff controls for the cafe speaker: previous, play or pause, skip, and volume. Rendered for staff only. */
export default function SpeakerControls({ tone = "light" }: { tone?: "light" | "dark" }) {
  const { call, isStaff } = useAuth();
  const toast = useToast();
  const [player, setPlayer] = useState<Player | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [volume, setVolume] = useState(50);
  const dragging = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const refresh = useCallback(async () => {
    try {
      const p = await call<Player>("/admin/songs/player");
      setPlayer(p); setError("");
      if (p.active && p.volume !== null && !dragging.current) setVolume(p.volume);
    } catch (e) { setPlayer(null); setError(e instanceof Error ? e.message : "Speaker unavailable"); }
  }, [call]);

  useEffect(() => {
    if (!isStaff) return;
    void refresh();
    const t = setInterval(() => { if (!document.hidden) void refresh(); }, 8000);
    return () => clearInterval(t);
  }, [isStaff, refresh]);

  if (!isStaff) return null;

  async function send(action: "play" | "pause" | "next" | "previous" | "volume", value?: number) {
    setBusy(true);
    try { await call("/admin/songs/player", { method: "POST", body: JSON.stringify({ action, volume: value }) }); await refresh(); }
    catch (e) { toast(e instanceof Error ? e.message : "The speaker didn't respond", "err"); }
    finally { setBusy(false); }
  }
  function changeVolume(v: number) {
    setVolume(v); dragging.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { void send("volume", v).finally(() => { dragging.current = false; }); }, 350);
  }

  const dark = tone === "dark";
  const btn = `grid h-11 w-11 place-items-center rounded-full border transition active:scale-90 disabled:opacity-40 ${dark ? "border-white/25 bg-white/10 text-white hover:bg-white/20" : "border-coffee-200 bg-white text-coffee-900 hover:border-ember-500"}`;
  const playing = player?.active && player.isPlaying;

  return (
    <div role="group" aria-label="Speaker controls" className={`flex flex-wrap items-center gap-3 ${dark ? "text-white" : "text-coffee-900"}`}>
      <button type="button" className={btn} aria-label="Previous song" disabled={busy || !player?.active} onClick={() => void send("previous")}><Icon name="skip" className="h-5 w-5 rotate-180" /></button>
      <button type="button" className={`${btn} !h-12 !w-12 ${dark ? "!bg-ember-500 !border-ember-500" : "!bg-coffee-900 !text-white"}`} aria-label={playing ? "Pause" : "Play"} disabled={busy} onClick={() => void send(playing ? "pause" : "play")}><Icon name={playing ? "pause" : "play"} className="h-5 w-5" /></button>
      <button type="button" className={btn} aria-label="Skip song" disabled={busy || !player?.active} onClick={() => void send("next")}><Icon name="skip" className="h-5 w-5" /></button>
      <label className="flex min-w-40 flex-1 items-center gap-2 text-sm font-semibold">
        <Icon name={volume === 0 ? "mute" : "volume"} className="h-5 w-5" />
        <span className="sr-only">Volume</span>
        <input type="range" min={0} max={100} step={5} value={volume} disabled={!player?.active || !player.canSetVolume} onChange={e => changeVolume(Number(e.target.value))} className="h-2 w-full flex-1 accent-orange-500" aria-valuetext={`${volume} percent`} />
        <span className="w-9 text-right tabular-nums">{volume}</span>
      </label>
      <p className={`w-full text-xs ${dark ? "text-coffee-300" : "text-coffee-600"}`} role="status">
        {error || player?.lastError || (player?.active ? `${player.device}${player.canSetVolume ? "" : " (volume is set on the device)"}` : "No active speaker. Open Spotify on the cafe device and play a song.")}
      </p>
    </div>
  );
}
