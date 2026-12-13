// app/admin/page.tsx
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CountUp, Empty, Gate, PageHeader, Spinner, Stagger, Item, itemVariant } from "@/components/ui";
import { useAuth, useToast } from "@/components/providers";
import { niceTime } from "@/lib/format";
import { Icon, type IconName } from "@/components/icon";
import SpeakerControls from "@/components/speaker-controls";
import { useSettings } from "@/components/use-settings";
import { parsePlaylistId } from "@/lib/playlist";
import type { SongRequest, SongSettings } from "@/lib/types";

type Overview = { date: string; reservations: { id: string; time: string; name: string; partySize: number; status: string; code?: string }[]; orders: { total: number; open: number; paid: number }; revenue: number; pendingSongs: number; lowStock?: { id: string; name: string; stock: number }[] };
type Queue = { moderationMode: "auto" | "manual"; pending: SongRequest[]; live: SongRequest[] };
const PRESET_BLOCKS = ["Baby Shark", "Never Gonna Give You Up"];
const statusTone: Record<string, string> = { pending: "bg-amber-100 text-amber-800", confirmed: "bg-blue-100 text-blue-800", arrived: "bg-green-100 text-green-800", cancelled: "bg-red-100 text-red-700" };

export default function AdminPage() { return <Gate need="staff"><Admin /></Gate>; }

function Admin() {
  const { call, isAdmin } = useAuth();
  const toast = useToast();
  const [overview, setOverview] = useState<Overview>();
  const [queue, setQueue] = useState<Queue>();
  const [settings, setSettings] = useState<SongSettings>();
  const [block, setBlock] = useState("");
  const [saving, setSaving] = useState(false);
  const [playlist, setPlaylist] = useState("");
  const { settings: pub } = useSettings();
  const songsOn = pub.features.songs;

  const loadAll = useCallback(async () => {
    const [o, q, s] = await Promise.allSettled([call<Overview>("/admin/overview"), call<Queue>("/admin/songs/queue"), call<SongSettings>("/admin/songs/settings")]);
    if (o.status === "fulfilled") setOverview(o.value); if (q.status === "fulfilled") setQueue(q.value); if (s.status === "fulfilled") { setSettings(s.value); setPlaylist(s.value.autoFillPlaylist ?? ""); }
    if ([o, q, s].some(x => x.status === "rejected")) toast("Some dashboard data could not be loaded", "err");
  }, [call, toast]);
  useEffect(() => { void loadAll(); const t = setInterval(() => { if (!document.hidden) void call<Queue>("/admin/songs/queue").then(setQueue).catch(() => {}); }, 10000); return () => clearInterval(t); }, [loadAll, call]);

  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("spotify");
    if (!s) return;
    toast(s === "connected" ? "Spotify connected" : "Spotify connection failed", s === "connected" ? "ok" : "err");
    window.history.replaceState(null, "", "/admin");
  }, [toast]);

  async function decide(item: SongRequest, status: "approved" | "rejected" | "cancelled") {
    try { await call(`/admin/songs/queue/${item.id}`, { method: "PATCH", body: JSON.stringify({ status }) }); toast(status === "approved" ? `"${item.title}" approved` : `"${item.title}" removed`, status === "approved" ? "ok" : "info"); setQueue(await call<Queue>("/admin/songs/queue")); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not update", "err"); }
  }
  async function save(patch: Partial<SongSettings>) {
    if (!settings || !isAdmin) return; setSaving(true);
    const prev = settings; setSettings({ ...settings, ...patch });
    try { setSettings(await call<SongSettings>("/admin/songs/settings", { method: "PATCH", body: JSON.stringify(patch) })); }
    catch (e) { setSettings(prev); toast(e instanceof Error ? e.message : "Could not save", "err"); }
    finally { setSaving(false); }
  }
  async function connectSpotify() {
    try { const { url } = await call<{ url: string }>("/admin/songs/spotify/login"); window.location.href = url; }
    catch (e) { toast(e instanceof Error ? e.message : "Could not start Spotify login", "err"); }
  }
  async function savePlaylist() {
    if (playlist.trim() && !parsePlaylistId(playlist)) return toast("That doesn't look like a Spotify playlist link", "err");
    await save({ autoFillPlaylist: playlist.trim() });
    toast("Playlist saved");
  }
  async function addBlock(v = block) { const t = v.trim(); if (!t || !settings) return; await save({ blocklist: [...new Set([...settings.blocklist, t])] }); setBlock(""); }

  const mode = settings?.moderationMode ?? "auto";
  const stats: [string, number, IconName, string, number?][] = overview ? [
    ["Reservations today", overview.reservations.length, "calendar", "from-amber-100 to-orange-50"],
    ["Orders today", overview.orders.total, "receipt", "from-orange-100 to-rose-50"],
    ["Cash collected", overview.revenue, "cash", "from-green-100 to-emerald-50", 2],
    ["Songs waiting", overview.pendingSongs, "music", "from-stone-100 to-amber-50"],
  ] : [];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow={isAdmin ? "Owner panel" : "Staff panel"} title={<>Admin <span className="text-grad">dashboard</span></>}>Today at a glance, plus the tools to run the counter, menu and music.</PageHeader>

      <Stagger className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {!overview && [0, 1, 2, 3].map(i => <div key={i} className="skeleton h-28" />)}
        {stats.map(([label, value, icon, tone, dec]) => (
          <Item key={label} variants={itemVariant} className={`min-w-0 overflow-hidden rounded-3xl border border-coffee-100 bg-gradient-to-br ${tone} p-4 shadow-soft sm:p-5`}>
            <div className="flex items-center justify-between gap-2"><p className="min-w-0 truncate text-[11px] font-bold uppercase tracking-wide text-coffee-600 sm:text-xs">{label}</p><Icon name={icon} className="h-5 w-5 shrink-0 text-coffee-700" /></div>
            <p className="mt-2 truncate font-display text-[clamp(1.25rem,6vw,1.875rem)] font-extrabold tabular-nums"><CountUp value={value} decimals={dec ?? 0} prefix={dec ? "₱" : ""} /></p>
          </Item>
        ))}
      </Stagger>

      <Stagger className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {([["/pos", "card", "Counter & POS", "Start orders by code, ring up walk-ins, take cash."], ["/kitchen", "chef", "Kitchen board", "Move orders from new to preparing to ready."], ["/floor", "clipboard", "Floor & waitlist", "Seat guests, free tables, manage the waitlist."], ["/admin/shifts", "clock", "Shifts & cash drawer", "Clock in and out, count the drawer."], ["/admin/schedule", "calendar", "Schedule & time off", "Who works when, and time-off requests."], ...(isAdmin ? [["/admin/report", "receipt", "Daily report", "Sales, refunds, staff and cash for any day. Print or download."], ["/admin/promos", "sparkles", "Promos & happy hours", "Discounts by day, time or date."], ["/admin/feedback", "star", "Customer feedback", "Ratings and comments from receipts."]] : []), ...(isAdmin ? [["/admin/tables", "dashboard", "Floor plan", "Add tables and place them on the map."]] : []), ["/admin/menu", "cake", "Menu manager", "Edit items, photos, prices, stock and availability."], ...(isAdmin ? [["/admin/analytics", "chart", "Sales & orders", "Revenue, best sellers and busy hours."], ["/admin/loyalty", "star", "Loyalty program", "Points rules, rewards and member lookup."], ["/admin/settings", "settings", "Cafe settings", "Hours, days off, features, POS, retention and your team."]] : []), ["/status", "monitor", "Customer screen", "The public order board for a counter TV."], ["/docs?g=staff-manual", "book", "Staff manual", "How to run a shift: POS, kitchen, reservations, music."]] as [string, IconName, string, string][]).map(([href, icon, t, b]) => (
          <Item key={href} variants={itemVariant}><Link href={href} className="card group flex h-full items-start gap-4 p-5 transition-shadow hover:shadow-lift"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-coffee-900 text-orange-100 transition group-hover:rotate-[-8deg] group-hover:scale-110"><Icon name={icon} className="h-6 w-6" /></span><div><p className="font-display text-lg font-bold">{t}</p><p className="mt-1 text-sm text-coffee-600">{b}</p></div></Link></Item>
        ))}
      </Stagger>

      <section className="card mt-8 p-4 sm:p-6">
        <h2 className="font-display text-2xl font-bold">Today's reservations</h2>
        <div className="mt-4 space-y-2">
          {!overview && <div className="skeleton h-14" />}
          {overview && !overview.reservations.length && <Empty icon="calendar" title="Nothing booked today" />}
          {overview?.reservations.map(r => <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-coffee-50/70 px-4 py-3 text-sm"><span className="w-20 font-bold tabular-nums">{niceTime(r.time)}</span><span className="flex-1 font-semibold">{r.name} · {r.partySize} guests</span><span className={`chip capitalize ${statusTone[r.status] ?? "bg-coffee-100"}`}>{r.status}</span><span className="rounded-lg bg-coffee-900 px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-white">{r.code}</span></div>)}
        </div>
      </section>

      {Boolean(overview?.lowStock?.length) && <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-6 rounded-2xl bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-900">Running low: {overview!.lowStock!.map(i => `${i.name} (${i.stock === 0 ? "sold out" : `${i.stock} left`})`).join(", ")}. <Link href="/admin/menu" className="underline">Restock in the menu manager</Link></motion.p>}

      {!songsOn && <p className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-900"><Icon name="mute" className="h-5 w-5" />Song requests are switched off. {isAdmin ? <Link href="/admin/settings" className="underline">Turn them on in Cafe settings → Music</Link> : "Ask the owner to turn them on."}</p>}

      <section className="card mt-6 p-4 sm:p-6" aria-label="Speaker" hidden={!songsOn}>
        <h2 className="font-display text-2xl font-bold">Speaker</h2>
        <p className="mt-1 text-sm text-coffee-600">Play, pause, skip and set the volume of the cafe speaker.</p>
        <div className="mt-4"><SpeakerControls /></div>
      </section>

      <section className="card mt-6 p-4 sm:p-6" hidden={!songsOn}>
        <div className="flex items-center justify-between"><h2 className="font-display text-2xl font-bold">Song requests</h2>{saving && <Spinner className="h-4 w-4 text-ember-600" />}</div>
        {!isAdmin && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Only the owner can change these settings. You can still approve and remove songs.</p>}
        {!settings ? <div className="skeleton mt-4 h-32" /> : (
          <>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-coffee-50/70 p-4">
                <p className="eyebrow !text-coffee-500">Moderation</p>
                <div className="relative mt-3 flex rounded-2xl bg-coffee-100 p-1" role="group" aria-label="Moderation mode">
                  {(["auto", "manual"] as const).map(m => <button key={m} type="button" disabled={!isAdmin} aria-pressed={mode === m} onClick={() => void save({ moderationMode: m })} className="relative flex-1 rounded-xl py-2.5 text-sm font-bold disabled:cursor-not-allowed">{mode === m && <motion.span layoutId="mod" className="absolute inset-0 rounded-xl bg-coffee-900" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}<span className={`relative ${mode === m ? "text-white" : "text-coffee-700"}`}>{m === "auto" ? "Auto-play" : "Approve first"}</span></button>)}
                </div>
                <p className="mt-2 text-xs text-coffee-600">{mode === "auto" ? "Requests join the queue right away." : "Requests wait here until you approve them."}</p>
              </div>
              <div className="rounded-2xl bg-coffee-50/70 p-4">
                <p className="eyebrow !text-coffee-500">Songs per person</p>
                <div className="mt-3 flex items-center gap-3">
                  <button type="button" disabled={!isAdmin} aria-label="Fewer" onClick={() => void save({ limits: { ...settings.limits, maxRequestsPerOrder: Math.max(1, settings.limits.maxRequestsPerOrder - 1) } })} className="grid h-11 w-11 place-items-center rounded-full border border-coffee-200 bg-white text-xl font-bold active:scale-90 disabled:opacity-40">−</button>
                  <AnimatePresence mode="popLayout"><motion.span key={settings.limits.maxRequestsPerOrder} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} className="w-10 text-center font-display text-3xl font-bold tabular-nums">{settings.limits.maxRequestsPerOrder}</motion.span></AnimatePresence>
                  <button type="button" disabled={!isAdmin} aria-label="More" onClick={() => void save({ limits: { ...settings.limits, maxRequestsPerOrder: Math.min(20, settings.limits.maxRequestsPerOrder + 1) } })} className="grid h-11 w-11 place-items-center rounded-full bg-coffee-900 text-xl font-bold text-white active:scale-90 disabled:opacity-40">+</button>
                  <span className="text-sm text-coffee-600">waiting at once</span>
                </div>
                <p className="mt-2 text-xs text-coffee-600">Max track length {Math.round(settings.limits.maxSongLengthMs / 60000)} min.</p>
              </div>
            </div>
            {isAdmin && (
              <div className="mt-4 rounded-2xl bg-coffee-50/70 p-4">
                <p className="eyebrow !text-coffee-500">Spotify</p>
                <div className="mt-3"><button type="button" onClick={() => void connectSpotify()} className="btn-primary btn-sm">Connect Spotify</button></div>
                <p className="mt-2 text-xs text-coffee-600">Needs Premium, and the cafe speaker must be playing something. Songs play in full on that speaker.</p>
                <div className="mt-5 border-t border-coffee-100 pt-4">
                  <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" className="h-5 w-5 accent-orange-500" checked={settings.autoFill} onChange={e => void save({ autoFill: e.target.checked })} />Keep music playing from a playlist when nobody has requested a song</label>
                  <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); void savePlaylist(); }}>
                    <input className="input !h-11" value={playlist} onChange={e => setPlaylist(e.target.value)} placeholder="Paste a Spotify playlist link" aria-label="Spotify playlist link" />
                    <button className="btn-primary btn-sm !px-5" type="submit">Save</button>
                  </form>
                  <p className="mt-2 text-xs text-coffee-600">It plays shuffled when the speaker is idle. Requested songs still jump the line, and it stays quiet if staff paused the music.</p>
                </div>
              </div>
            )}
            <div className="mt-6">
              <h3 className="font-sans text-sm font-bold">Blocklist</h3>
              <p className="text-xs text-coffee-600">Blocks any song whose title, artist or id contains the text.</p>
              {isAdmin && <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); void addBlock(); }}><input className="input !h-11" value={block} onChange={e => setBlock(e.target.value)} placeholder="Title, artist, or track id" aria-label="Text to block" /><button className="btn-primary btn-sm !px-5" type="submit">Block</button></form>}
              {isAdmin && <div className="mt-2 flex flex-wrap gap-2">{PRESET_BLOCKS.filter(p => !settings.blocklist.includes(p)).map(p => <button key={p} type="button" onClick={() => void addBlock(p)} className="chip border border-coffee-200 bg-white text-coffee-700 hover:border-ember-500">+ {p}</button>)}</div>}
              <ul className="mt-3 flex flex-wrap gap-2"><AnimatePresence>{settings.blocklist.map(b => <motion.li key={b} layout initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} className="flex items-center gap-2 rounded-full bg-coffee-900 py-1.5 pl-3 pr-2 text-xs font-bold text-white">{b}{isAdmin && <button type="button" aria-label={`Unblock ${b}`} onClick={() => void save({ blocklist: settings.blocklist.filter(x => x !== b) })} className="grid h-6 w-6 place-items-center rounded-full bg-white/20 hover:bg-white/30"><Icon name="x" className="h-3.5 w-3.5" /></button>}</motion.li>)}</AnimatePresence>{!settings.blocklist.length && <li className="text-xs text-coffee-500">Nothing blocked.</li>}</ul>
            </div>
          </>
        )}
      </section>

      {mode === "manual" && (
        <section className="card mt-6 p-4 sm:p-6">
          <h2 className="font-display text-2xl font-bold">Waiting for approval</h2>
          <div className="mt-4 space-y-3">
            {queue && !queue.pending.length && <Empty icon="check" title="All caught up">No requests are waiting.</Empty>}
            <AnimatePresence>{queue?.pending.map(s => <motion.div key={s.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }} className="flex items-center gap-3 rounded-2xl bg-coffee-50/70 p-3">
              {s.albumArt && <img src={s.albumArt} alt="" className="h-12 w-12 rounded-xl object-cover" />}
              <div className="min-w-0 flex-1"><p className="truncate font-bold">{s.title}</p><p className="truncate text-xs text-coffee-600">{s.artist} · {s.requestedBy}</p></div>
              <button type="button" onClick={() => void decide(s, "approved")} className="btn !bg-green-600 btn-sm text-white hover:!bg-green-700">Approve</button><button type="button" onClick={() => void decide(s, "rejected")} className="btn-ghost btn-sm">Reject</button></motion.div>)}</AnimatePresence>
          </div>
        </section>
      )}

      <section className="card mt-6 p-4 sm:p-6">
        <h2 className="font-display text-2xl font-bold">Live queue</h2>
        <div className="mt-4 space-y-2">
          {queue && !queue.live.length && <Empty icon="playlist" title="The queue is empty" />}
          <AnimatePresence>{queue?.live.map((s, i) => <motion.div key={s.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -30 }} className="flex items-center gap-3 rounded-2xl bg-coffee-50/70 px-4 py-2.5 text-sm"><span className="w-5 font-display font-bold text-coffee-400">{i + 1}</span><span className="min-w-0 flex-1 truncate"><b>{s.title}</b> <span className="text-coffee-600">· {s.artist}</span></span><button type="button" onClick={() => void decide(s, "cancelled")} className="btn-ghost btn-sm !text-red-600">Remove</button></motion.div>)}</AnimatePresence>
        </div>
      </section>
    </main>
  );
}
