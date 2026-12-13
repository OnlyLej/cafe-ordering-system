// app/songs/page.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Empty, Equalizer, PageHeader, Spinner } from "@/components/ui";
import { useAuth, useToast } from "@/components/providers";
import CaptchaDialog, { CAPTCHA_ON } from "@/components/captcha-dialog";
import LyricsSync from "@/components/lyrics-sync";
import { useSettings } from "@/components/use-settings";
import SpeakerControls from "@/components/speaker-controls";
import type { SongRequest } from "@/lib/types";
import { Icon } from "@/components/icon";

type Track = { provider: string; trackId: string; title: string; artist: string; albumArt?: string; durationMs: number; explicit: boolean };
type NowPlaying = { enabled: boolean; playing: boolean; trackId?: string; title?: string; artist?: string; albumArt?: string; progressMs?: number; durationMs?: number; requestedBy?: string };
type Live = NowPlaying & { at: number };

const mins = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const Art = ({ src, className }: { src?: string; className: string }) => src
    ? <img src={src} alt="" className={`${className} object-cover`} />
  : <div aria-hidden className={`${className} grid place-items-center bg-coffee-100 text-coffee-500`}><Icon name="music" className="h-1/2 w-1/2" /></div>;

export default function SongsPage() {
  const { user, isStaff, signIn, call } = useAuth();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Track[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [queue, setQueue] = useState<SongRequest[]>([]);
  const [queueLoaded, setQueueLoaded] = useState(false);
  const [adding, setAdding] = useState("");
  const [askCaptcha, setAskCaptcha] = useState<Track | null>(null);
  const [showLyrics, setShowLyrics] = useState(false);
  const { settings, loaded } = useSettings();
  const [np, setNp] = useState<Live | null>(null);
  const [, setTick] = useState(0);

  const searchCache = useRef(new Map<string, Track[]>());
  const callRef = useRef(call);
  useEffect(() => { callRef.current = call; });

  const loadQueue = useCallback(async () => {
    try { setQueue(await callRef.current<SongRequest[]>("/songs/queue")); } catch { /* keep the last known queue */ }
    setQueueLoaded(true);
  }, []);
  useEffect(() => { void loadQueue(); const t = setInterval(() => { if (!document.hidden) void loadQueue(); }, 8000); return () => clearInterval(t); }, [loadQueue, user]);

  // What is playing on the cafe speaker. Polls every 5s; the clock below fills the gaps.
  const pollNp = useRef<() => void>(() => {});
  const memoNpRefresh = () => { setTimeout(() => pollNp.current(), 1500); };
  useEffect(() => {
    let stop = false;
    const poll = async () => {
      try {
        const b = await fetch("/api/v1/songs/now-playing", { cache: "no-store" }).then(r => r.json());
        if (!stop && b.data) setNp({ ...b.data, at: Date.now() });
      } catch { /* keep the last known state */ }
    };
    pollNp.current = () => { void poll(); };
    void poll();
    const t = setInterval(() => { if (!document.hidden) void poll(); }, 5000);
    return () => { stop = true; clearInterval(t); };
  }, []);
  useEffect(() => { if (!np?.playing) return; const t = setInterval(() => setTick(x => x + 1), 1000); return () => clearInterval(t); }, [np?.playing]);
  useEffect(() => { if (np?.trackId) void loadQueue(); }, [np?.trackId, loadQueue]);

  const live = np?.trackId ? np : null;
  const livePos = live ? Math.min(live.durationMs ?? 0, (live.progressMs ?? 0) + (live.playing ? Date.now() - live.at : 0)) : 0;
  const liveFrac = live?.durationMs ? livePos / live.durationMs : 0;
  const upNext = queue.filter(s => s.trackId !== live?.trackId);
  const first = live ? undefined : upNext[0];
  const waiting = live ? upNext : upNext.slice(1);
  const show = live
    ? { id: live.trackId ?? "live", title: live.title ?? "", artist: live.artist, albumArt: live.albumArt, requestedBy: live.requestedBy }
    : first;

  // Debounced live search: waits for a pause in typing, skips short queries, reuses earlier results
  useEffect(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 3) { setResults(null); setSearching(false); return; }
    const cached = searchCache.current.get(q);
    if (cached) { setResults(cached); setSearching(false); return; }
    setSearching(true);
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/v1/songs/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal }); const b = await r.json();
        if (!r.ok) throw new Error(b.error?.message ?? "Search is unavailable");
        searchCache.current.set(q, b.data); setResults(b.data); setSearching(false);
      } catch (e) { if ((e as Error).name === "AbortError") return; setSearching(false); setResults([]); toast(e instanceof Error ? e.message : "Search failed", "err"); }
    }, 700);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [query, toast]);

  /** Pressing Add. The captcha pop-up only appears now, never sitting on the page. */
  function add(track: Track) {
    if (!user) { toast("Sign in to add songs", "info"); void signIn(); return; }
    if (CAPTCHA_ON) { setAskCaptcha(track); return; }
    void send(track, "");
  }
  async function send(track: Track, token: string) {
    setAskCaptcha(null);
    setAdding(track.trackId);
    try {
      const res = await call<{ status: string; playback?: string }>("/songs/requests", { method: "POST", body: JSON.stringify({ trackId: track.trackId, title: track.title, artist: track.artist, albumArt: track.albumArt, durationMs: track.durationMs, provider: "spotify", explicit: track.explicit, turnstileToken: token }) });
      toast(res.status === "pending" ? "Sent! Staff will approve it shortly." : res.playback === "started" ? `Playing "${track.title}" now` : `Added "${track.title}" to the queue`);
      memoNpRefresh();
      await loadQueue();
    } catch (e) { toast(e instanceof Error ? e.message : "Could not add the song", "err"); }
    finally { setAdding(""); }
  }
  async function remove(item: SongRequest) {
    try { await call(`/songs/requests/${item.id}`, { method: "DELETE" }); toast("Removed from the queue", "info"); await loadQueue(); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not remove it", "err"); }
  }
  const inQueue = (id: string) => queue.some(s => s.trackId === id);
  const nowActive = Boolean(live?.playing);

  if (loaded && !settings.features.songs) return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:px-5">
      <Empty icon="headphones" title="Song requests are off right now">The cafe has paused the room playlist. Check back soon.</Empty>
    </main>
  );

  return (
    <main className="mx-auto max-w-6xl overflow-x-clip px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <CaptchaDialog open={Boolean(askCaptcha)} onClose={() => setAskCaptcha(null)} onToken={t => { if (askCaptcha) void send(askCaptcha, t); }} title="Add this song" />
      <PageHeader eyebrow="Music at the cafe" title={<>The room <span className="text-grad">playlist</span></>}>Search any song and add it to the queue. It joins the line and plays in full on the cafe speaker.</PageHeader>

      {/* Now playing */}
      <section aria-label="Now playing" className="relative mt-8 overflow-hidden rounded-[2rem] bg-coffee-950 p-6 text-white shadow-lift sm:p-8">
        <AnimatePresence mode="wait">
          {show?.albumArt && <motion.div key={show.id} initial={{ opacity: 0 }} animate={{ opacity: 0.35 }} exit={{ opacity: 0 }} className="absolute inset-0 scale-125 bg-cover bg-center blur-3xl" style={{ backgroundImage: `url(${show.albumArt})` }} aria-hidden />}
        </AnimatePresence>
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-coffee-950/80 to-transparent" />
        <div className="relative flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative shrink-0">
            <motion.div animate={{ rotate: nowActive ? 360 : 0 }} transition={nowActive ? { repeat: Infinity, duration: 9, ease: "linear" } : { duration: 0.6 }} className="relative h-40 w-40 overflow-hidden rounded-full border-[6px] border-coffee-900 bg-coffee-900 shadow-glow sm:h-44 sm:w-44">
              <Art src={show?.albumArt} className="h-full w-full" />
              <div aria-hidden className="absolute inset-0 rounded-full bg-[repeating-radial-gradient(circle,transparent_0_5px,rgba(0,0,0,.12)_5px_6px)]" />
              <div aria-hidden className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-coffee-900 bg-cream" />
            </motion.div>
          </div>
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.24em] text-orange-300 sm:justify-start">{nowActive ? <><Equalizer className="h-4" /> Now playing</> : show ? (live ? "Paused" : "Up first") : "Nothing playing"}</p>
            <AnimatePresence mode="wait">
              <motion.div key={show?.id ?? "none"} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
                <p className="mt-2 truncate font-display text-3xl font-bold sm:text-4xl">{show?.title ?? "The queue is empty"}</p>
                <p className="mt-1 truncate text-coffee-300">{show ? `${show.artist ?? "Unknown artist"}${show.requestedBy ? ` · requested by ${show.requestedBy}` : ""}` : "Add a song below and it starts here."}</p>
              </motion.div>
            </AnimatePresence>
            {live && (
              <div className="mt-5">
                <div className="h-1.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={Math.round(liveFrac * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Track progress"><motion.div className="h-full rounded-full bg-gradient-to-r from-ember-400 to-ember-600" animate={{ width: `${liveFrac * 100}%` }} transition={{ ease: "linear", duration: 1 }} /></div>
                <div className="mt-1.5 flex justify-between text-xs tabular-nums text-coffee-300"><span>{mins(livePos)}</span><span>{mins(live.durationMs ?? 0)}</span></div>
              </div>
            )}
            {isStaff && <div className="mt-4"><SpeakerControls tone="dark" /></div>}
            <p className="mt-3 text-xs text-coffee-400">Songs play in full on the cafe speaker, in the order they were added.</p>
          </div>
        </div>
        {live && settings.features.lyrics && (
          <div className="relative mt-6 border-t border-white/10 pt-4">
            <button type="button" onClick={() => setShowLyrics(v => !v)} aria-expanded={showLyrics} className="flex min-h-10 items-center gap-2 rounded-full bg-white/10 px-4 text-xs font-bold uppercase tracking-wider text-orange-200 transition hover:bg-white/20 active:scale-95"><Icon name="note" className="h-4 w-4" />{showLyrics ? "Hide lyrics" : "Show lyrics"}</button>
            <AnimatePresence initial={false}>
              {showLyrics && (
                <motion.div key="lyr" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                  <LyricsSync className="mt-3" track={{ trackId: live.trackId, title: live.title, artist: live.artist, durationMs: live.durationMs }} clock={{ progressMs: live.progressMs ?? 0, playing: live.playing, at: live.at }} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </section>

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] [&>*]:min-w-0">
        <section aria-label="Search">
          <h2 className="font-display text-2xl font-bold">Find a song</h2>
          <label className="relative mt-4 block"><span className="sr-only">Search songs</span>
            <span aria-hidden className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-coffee-400"><Icon name="search" className="h-5 w-5" /></span>
            <input className="input !h-14 !rounded-full !pl-12 !pr-12 !text-base" value={query} onChange={e => setQuery(e.target.value)} placeholder="Song, artist, or album" autoComplete="off" />
            {searching && <span className="absolute right-5 top-1/2 -translate-y-1/2 text-ember-600"><Spinner className="h-5 w-5" /></span>}
          </label>
          <div className="mt-4 space-y-2.5">
            {results === null && !searching && <Empty icon="headphones" title="What do you feel like hearing?">Start typing and results appear after a short pause.</Empty>}
            {results?.length === 0 && !searching && <Empty icon="search" title="No songs found">Try a different spelling or an artist's name.</Empty>}
            <AnimatePresence initial={false}>
              {results?.map((t, i) => {
                const queued = inQueue(t.trackId);
                return (
                  <motion.article key={t.trackId} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }} className="flex min-w-0 items-center gap-3 overflow-hidden rounded-2xl border border-coffee-100 bg-white p-2.5 pr-3 shadow-soft transition-shadow hover:shadow-lift">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl"><Art src={t.albumArt} className="h-full w-full" /></div>
                    <div className="min-w-0 flex-1"><p className="truncate font-bold">{t.title}{t.explicit && <span className="chip ml-2 bg-coffee-100 text-coffee-600">E</span>}</p><p className="truncate text-sm text-coffee-600">{t.artist} · {mins(t.durationMs)}</p></div>
                    <button type="button" disabled={queued || adding === t.trackId} onClick={() => add(t)} className={`${queued ? "btn-ghost btn-sm !opacity-100 !text-green-700" : "btn-primary btn-sm"} w-[5.75rem] shrink-0 justify-center whitespace-nowrap`}>{adding === t.trackId ? <Spinner className="h-4 w-4" /> : queued ? <><Icon name="check" className="h-4 w-4" /> Queued</> : <><Icon name="plus" className="h-4 w-4" /> Add</>}</button>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
        </section>

        <section aria-label="Up next">
          <div className="flex items-center justify-between"><h2 className="font-display text-2xl font-bold">Up next</h2><span className="chip bg-coffee-900 text-white">{waiting.length}</span></div>
          <div className="mt-4 space-y-2.5 overflow-x-clip">
            {!queueLoaded && [0, 1, 2].map(i => <div key={i} className="skeleton h-16" />)}
            {queueLoaded && waiting.length === 0 && <Empty icon="playlist" title="Nothing queued after this">Be the first to add a song.</Empty>}
            <AnimatePresence initial={false}>
              {waiting.map((s, i) => (
                <motion.div key={s.id} layout="position" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ type: "spring", stiffness: 320, damping: 30 }} className="flex items-center gap-3 rounded-2xl border border-coffee-100 bg-white p-2.5 pr-3 shadow-soft">
                  <span className="w-6 shrink-0 text-center font-display text-lg font-bold text-coffee-300">{i + 1}</span>
                  <Art src={s.albumArt} className="h-12 w-12 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1"><p className="truncate font-bold">{s.title}</p><p className="truncate text-xs text-coffee-600">{s.artist ?? "Unknown artist"}{s.requestedBy ? ` · ${s.requestedBy}` : ""}</p></div>
                  {(isStaff || s.mine) && <button type="button" onClick={() => void remove(s)} aria-label={`Remove ${s.title}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-coffee-200 transition hover:border-red-400 hover:text-red-600 active:scale-90"><Icon name="x" className="h-4 w-4" /></button>}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </section>
      </div>
    </main>
  );
}
