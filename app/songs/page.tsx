"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AuthButton from "@/components/auth-button";
import { auth } from "@/lib/firebase";

type Track = { provider: string; trackId: string; title: string; artist: string; albumArt?: string; durationMs: number; explicit: boolean; previewUrl?: string };
type QueueItem = { id: string; title: string; artist?: string; status: string; albumArt?: string; durationMs?: number; previewUrl?: string; autoQueued?: boolean };

async function token() { return auth.currentUser?.getIdToken(); }

function signedIn() { return new Promise(resolve => auth.onAuthStateChanged(user => resolve(Boolean(user)))); }

export default function SongsPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Track[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [playingId, setPlayingId] = useState("");
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [autoPlay, setAutoPlay] = useState(true);
  const [searching, setSearching] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);

  const loadQueue = useCallback(async () => {
    const response = await fetch("/api/v1/songs/queue");
    const body = await response.json();
    if (response.ok) setQueue((body.data ?? []) as QueueItem[]);
  }, []);

  useEffect(() => { void signedIn().then(ok => { if (ok) void loadQueue(); }); }, [loadQueue]);

  const playable = useMemo(() => queue.filter(item => item.status !== "rejected" && item.status !== "cancelled"), [queue]);
  const nowPlaying = playable.find(item => item.id === playingId) ?? playable[0];
  const upNext = playable.filter(item => item.id !== nowPlaying?.id).slice(0, 5);

  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(false);
  }, []);

  /** Plays one track and hands over to the next when it finishes. */
  const play = useCallback((item: QueueItem) => {
    if (!item.previewUrl) { setPlayingId(item.id); return; }
    audio.current?.pause();
    const element = new Audio(item.previewUrl);
    audio.current = element;
    setPlayingId(item.id);
    setPlaying(true);
    element.onended = () => { setPlayingId(""); setPlaying(false); };
    element.onerror = () => { setPlaying(false); };
    void element.play().catch(() => setPlaying(false));
  }, []);

  /** Auto-advance: when a track ends, the next queue item starts by itself. */
  useEffect(() => {
    if (!autoPlay || playing || !playable.length) return;
    const next = playable[0];
    const timer = setTimeout(() => { if (next?.previewUrl) play(next); }, 600);
    return () => clearTimeout(timer);
  }, [autoPlay, playing, playable, play]);

  useEffect(() => stop, [stop]);

  async function search() {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    setError(""); setSearching(true); setNote("Searching…");
    const response = await fetch(`/api/v1/songs/search?q=${encodeURIComponent(trimmed)}`);
    const body = await response.json();
    if (!response.ok) { setNote(""); setError(body.error?.message ?? "Search is unavailable"); setSearching(false); return; }
    setResults((body.data ?? []) as Track[]);
    setNote(""); setSearching(false);
  }

  async function request(track: Track) {
    setError(""); setNote(`Adding ${track.title}…`);
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const bearer = await token();
    if (bearer) headers.Authorization = `Bearer ${bearer}`;
    const response = await fetch("/api/v1/songs/requests", { method: "POST", headers, body: JSON.stringify({ orderId: "walkin", trackId: track.trackId, title: track.title, artist: track.artist, albumArt: track.albumArt, durationMs: track.durationMs, provider: track.provider, previewUrl: track.previewUrl, explicit: track.explicit }) });
    const body = await response.json();
    if (response.ok) {
      setNote("Added to the queue. It plays on its own unless staff remove it.");
      await loadQueue();
    } else {
      setError(body.error?.message ?? "Could not add the song");
      setNote("");
    }
  }

  const remove = async (item: QueueItem) => {
    const bearer = await token();
    const response = await fetch(`/api/v1/songs/requests/${item.id}`, { method: "DELETE", headers: bearer ? { Authorization: `Bearer ${bearer}` } : {} });
    if (response.ok) { if (playingId === item.id) stop(); await loadQueue(); }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 lg:py-14">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-coffee-500">Music at the cafe</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-coffee-900 lg:text-5xl">Room playlist</h1>
          <p className="mt-3 max-w-xl text-coffee-700">Search the library and add a track. It joins the queue and plays on its own &mdash; no voting, no waiting.</p>
        </div>
        <AuthButton />
      </div>

      <section aria-label="Now playing" className="mt-8 rounded-3xl border border-coffee-100 bg-coffee-900 p-6 text-white shadow-md">
        {nowPlaying ? (
          <div className="flex flex-wrap items-center gap-5">
            {nowPlaying.albumArt
              ? <img src={nowPlaying.albumArt} alt="" className="h-24 w-24 shrink-0 rounded-2xl object-cover" />
              : <div className="grid h-24 w-24 shrink-0 place-items-center rounded-2xl bg-coffee-700 text-3xl" aria-hidden="true">&#127925;</div>}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-200">Now playing</p>
              <p className="mt-1 truncate text-2xl font-bold">{nowPlaying.title}</p>
              <p className="truncate text-sm text-coffee-300">{nowPlaying.artist ?? "Unknown artist"}</p>
              {!nowPlaying.previewUrl && <p className="mt-2 text-xs text-orange-200">Preview unavailable for this track.</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <label className="press hit flex cursor-pointer items-center gap-2 rounded-xl border border-white/25 px-3 py-2 text-sm font-semibold">
                <input type="checkbox" checked={autoPlay} onChange={event => setAutoPlay(event.target.checked)} className="h-4 w-4" />
                Auto-play
              </label>
              {playing ? (
                <button type="button" onClick={stop} className="press hit h-12 rounded-xl bg-white px-5 font-bold text-coffee-900">Pause</button>
              ) : (
                <button type="button" onClick={() => nowPlaying && play(nowPlaying)} disabled={!nowPlaying.previewUrl} className="press hit h-12 rounded-xl bg-white px-5 font-bold text-coffee-900 disabled:opacity-40">Play</button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-coffee-300">The queue is empty. Add a track and it starts here.</p>
        )}
      </section>

      <form className="mt-8 flex gap-2" onSubmit={event => { event.preventDefault(); void search(); }}>
        <label className="sr-only" htmlFor="song-search">Song search</label>
        <input id="song-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Song, artist, or album" className="h-14 flex-1 rounded-2xl border border-coffee-100 bg-white px-5 text-base shadow-sm" />
        <button type="submit" disabled={searching} className="press h-14 rounded-2xl bg-coffee-900 px-6 font-bold text-white hover:bg-coffee-700 disabled:opacity-50">{searching ? "Searching…" : "Search"}</button>
      </form>

      {(error || note) && <p role="status" className={`mt-4 rounded-xl px-4 py-3 text-sm font-semibold ${error ? "bg-red-50 text-red-700" : "bg-orange-50 text-coffee-900"}`}>{error || note}</p>}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section aria-label="Search results">
          <h2 className="text-lg font-bold text-coffee-900">Search results</h2>
          <div className="mt-4 space-y-3">
            {results.length === 0 && !searching && <p className="rounded-2xl border border-dashed border-coffee-100 bg-white p-6 text-sm text-coffee-700">Search for a song to add it to the room queue.</p>}
            {results.map(track => (
              <article key={track.trackId} className="group flex items-center gap-4 rounded-2xl border border-coffee-100 bg-white p-3 shadow-sm">
                {track.albumArt ? <img src={track.albumArt} alt="" className="h-14 w-14 rounded-xl object-cover" /> : <div className="grid h-14 w-14 place-items-center rounded-xl bg-coffee-50 text-xl" aria-hidden="true">&#127925;</div>}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-coffee-900">{track.title}</p>
                  <p className="truncate text-sm text-coffee-700">{track.artist} &middot; {Math.round(track.durationMs / 60000)} min{track.explicit ? " &middot; Explicit" : ""}</p>
                </div>
                <button type="button" onClick={() => void request(track)} className="press hit rounded-full bg-coffee-900 px-4 py-2 text-sm font-bold text-white">Add to queue</button>
              </article>
            ))}
          </div>
        </section>

        <section aria-label="Up next">
          <h2 className="text-lg font-bold text-coffee-900">Up next</h2>
          <div className="mt-4 space-y-2">
            {upNext.length === 0 && <p className="rounded-2xl border border-dashed border-coffee-100 bg-white p-6 text-sm text-coffee-700">Nothing queued after this. Add more tracks.</p>}
            {upNext.map(item => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-coffee-100 bg-white p-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-coffee-900">{item.title}</p>
                  <p className="truncate text-xs text-coffee-500">{item.artist ?? "Unknown artist"}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => play(item)} aria-label={`Play ${item.title}`} className="press hit grid h-10 w-10 place-items-center rounded-full border border-coffee-200 text-coffee-700">&#9654;</button>
                  <button type="button" onClick={() => void remove(item)} aria-label={`Remove ${item.title} from the queue`} className="press hit grid h-10 w-10 place-items-center rounded-full border border-coffee-200 text-coffee-700">&times;</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
