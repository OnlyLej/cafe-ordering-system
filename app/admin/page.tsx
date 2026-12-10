"use client";

import { useCallback, useEffect, useState } from "react";
import AuthButton from "@/components/auth-button";
import { auth } from "@/lib/firebase";

type QueueItem = { id: string; title: string; artist?: string; status: string; previewUrl?: string };
type SongSettings = { provider: string; playbackMode: string; moderationMode: "auto" | "manual"; limits: { maxRequestsPerOrder: number; maxSongLengthMs: number }; blocklist: string[] };
const cards: [string, string, string, string][] = [
  ["/pos", "Counter & POS", "Start reservation orders by code and take cash payments.", "POS"],
  ["/admin/menu", "Menu manager", "Add items, manage the catalog, and publish the live menu.", "MENU"],
  ["/docs", "Staff guide", "Setup, runbook, and role notes for customers, staff, and the owner.", "DOCS"],
];
const PRESET_BLOCKS = ["Baby Shark", "Never Gonna Give You Up"];

export default function AdminPage() {
  const [role, setRole] = useState<string>();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [settings, setSettings] = useState<SongSettings>();
  const [note, setNote] = useState("");
  const [blockInput, setBlockInput] = useState("");

  const loadQueue = useCallback(async () => {
    const bearer = await auth.currentUser?.getIdToken();
    const response = await fetch("/api/v1/admin/songs/queue", { headers: bearer ? { Authorization: `Bearer ${bearer}` } : {} });
    const body = await response.json();
    if (response.ok) setQueue((body.data?.items ?? []) as QueueItem[]);
  }, []);

  const loadSettings = useCallback(async () => {
    const bearer = await auth.currentUser?.getIdToken();
    const response = await fetch("/api/v1/admin/songs/settings", { headers: bearer ? { Authorization: `Bearer ${bearer}` } : {} });
    const body = await response.json();
    if (response.ok) setSettings(body.data as SongSettings);
  }, []);

  useEffect(() => auth.onAuthStateChanged(async user => {
    setRole(user ? String((await user.getIdTokenResult()).claims.role ?? "customer") : undefined);
  }), []);

  useEffect(() => {
    if (role !== "staff" && role !== "admin") return;
    void loadQueue(); void loadSettings();
    const timer = setInterval(() => void loadQueue(), 10000);
    return () => clearInterval(timer);
  }, [role, loadQueue, loadSettings]);

  async function decide(item: QueueItem, status: "approved" | "rejected" | "autoqueued") {
    const bearer = await auth.currentUser?.getIdToken();
    const response = await fetch(`/api/v1/admin/songs/queue/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) }, body: JSON.stringify({ status }) });
    const body = await response.json();
    setNote(response.ok ? `${item.title} ${status === "rejected" ? "removed" : "queued"}.` : body.error?.message ?? "Could not update the song");
    await loadQueue();
  }

  async function saveSettings(patch: Partial<SongSettings>) {
    if (!settings) return;
    const bearer = await auth.currentUser?.getIdToken();
    const response = await fetch("/api/v1/admin/songs/settings", { method: "PATCH", headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) }, body: JSON.stringify({ ...settings, ...patch }) });
    const body = await response.json();
    if (response.ok) setSettings(body.data as SongSettings);
    else setNote(body.error?.message ?? "Could not save settings");
  }

  async function addBlock() {
    const value = blockInput.trim();
    if (!value || !settings) return;
    await saveSettings({ blocklist: [...new Set([...settings.blocklist, value])] });
    setBlockInput("");
  }

  if (role !== "staff" && role !== "admin") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <div className="rounded-3xl border border-coffee-100 bg-white p-10 text-center shadow-sm">
          <h1 className="text-3xl font-bold">Staff sign in</h1>
          <p className="mt-3 text-coffee-700">The admin panel is for staff and the owner. Use a Google account with the staff or admin role.</p>
          <div className="mt-6 flex justify-center"><AuthButton /></div>
        </div>
      </main>
    );
  }

  const moderation = settings?.moderationMode ?? "auto";

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 lg:py-14">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-coffee-500">{role === "admin" ? "Owner" : "Staff"} panel</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-coffee-900">Admin</h1>
        </div>
        <AuthButton />
      </div>

      {note && <p role="status" className="mt-6 rounded-xl bg-orange-100 px-4 py-3 text-sm font-semibold text-coffee-900">{note}</p>}

      <div className="stagger mt-8 grid gap-5 md:grid-cols-3">
        {cards.map(([href, title, body, mark]) => (
          <a key={href} href={href} className="group rounded-3xl border border-coffee-100 bg-white p-6 shadow-sm transition">
            <span className="text-xs font-black tracking-[0.2em] text-coffee-500">{mark}</span>
            <h2 className="mt-3 text-xl font-bold text-coffee-900 underline-draw">{title}</h2>
            <p className="mt-2 text-sm text-coffee-700">{body}</p>
          </a>
        ))}
      </div>

      {settings && (
        <section className="mt-10 rounded-3xl border border-coffee-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-coffee-900">Song requests</h2>
          <p className="mt-1 text-sm text-coffee-700">Auto mode plays every request immediately. Manual mode holds each one for you to approve.</p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <fieldset className="rounded-2xl border border-coffee-100 bg-coffee-50/60 p-4">
              <legend className="px-1 text-xs font-semibold uppercase tracking-[0.18em] text-coffee-500">Moderation</legend>
              <div className="mt-2 flex gap-2" role="group" aria-label="Moderation mode">
                <button type="button" aria-pressed={moderation === "auto"} onClick={() => void saveSettings({ moderationMode: "auto" })} className={`press hit flex-1 rounded-xl px-4 py-3 text-sm font-bold ${moderation === "auto" ? "bg-coffee-900 text-white" : "border border-coffee-100 bg-white text-coffee-800"}`}>Auto-play</button>
                <button type="button" aria-pressed={moderation === "manual"} onClick={() => void saveSettings({ moderationMode: "manual" })} className={`press hit flex-1 rounded-xl px-4 py-3 text-sm font-bold ${moderation === "manual" ? "bg-coffee-900 text-white" : "border border-coffee-100 bg-white text-coffee-800"}`}>Manual review</button>
              </div>
              <p className="mt-2 text-xs text-coffee-500">{moderation === "auto" ? "Requests play right away." : "Requests wait here for you."}</p>
            </fieldset>

            <div className="rounded-2xl border border-coffee-100 bg-coffee-50/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-coffee-500">Per-order limit</p>
              <div className="mt-2 flex items-center gap-3">
                <button type="button" aria-label="Fewer requests per order" onClick={() => void saveSettings({ limits: { ...settings.limits, maxRequestsPerOrder: Math.max(1, settings.limits.maxRequestsPerOrder - 1) } })} className="press hit grid h-11 w-11 place-items-center rounded-full border border-coffee-100 bg-white text-lg font-bold">&#8722;</button>
                <span className="roll w-8 text-center text-xl font-bold tabular-nums" data-changed="true">{settings.limits.maxRequestsPerOrder}</span>
                <button type="button" aria-label="More requests per order" onClick={() => void saveSettings({ limits: { ...settings.limits, maxRequestsPerOrder: Math.min(20, settings.limits.maxRequestsPerOrder + 1) } })} className="press hit grid h-11 w-11 place-items-center rounded-full border border-coffee-100 bg-white text-lg font-bold">+</button>
                <span className="text-sm text-coffee-600">songs per order</span>
              </div>
              <p className="mt-2 text-xs text-coffee-500">Max track length: {Math.round(settings.limits.maxSongLengthMs / 60000)} min</p>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-bold text-coffee-900">Blocklist</h3>
            <p className="mt-1 text-xs text-coffee-500">Blocked track IDs are rejected at request time.</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); void addBlock(); }}>
              <label className="sr-only" htmlFor="block-input">Track to block</label>
              <input id="block-input" value={blockInput} onChange={event => setBlockInput(event.target.value)} placeholder="Track ID or title" className="h-11 flex-1 rounded-xl border border-coffee-100 bg-coffee-50 px-3 text-sm" />
              <button type="submit" className="press hit h-11 rounded-xl bg-coffee-900 px-4 text-sm font-bold text-white">Block</button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {PRESET_BLOCKS.map(title => (
                <button key={title} type="button" onClick={() => void saveSettings({ blocklist: [...new Set([...settings.blocklist, title])] })} className="press hit rounded-full border border-coffee-100 bg-white px-3 py-1.5 text-xs font-semibold text-coffee-700">Block &ldquo;{title}&rdquo;</button>
              ))}
            </div>
            {settings.blocklist.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {settings.blocklist.map(entry => (
                  <li key={entry} className="flex items-center gap-2 rounded-full bg-coffee-900 px-3 py-1.5 text-xs font-bold text-white">
                    {entry}
                    <button type="button" aria-label={`Unblock ${entry}`} onClick={() => void saveSettings({ blocklist: settings.blocklist.filter(item => item !== entry) })} className="hit grid h-5 w-5 place-items-center rounded-full text-orange-200">&times;</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {moderation === "manual" && (
        <section className="mt-6 rounded-3xl border border-coffee-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-coffee-900">Waiting on you</h2>
          <p className="mt-1 text-sm text-coffee-700">These requests are held until you approve them.</p>
          <div className="mt-4 space-y-3">
            {queue.length === 0 && <p className="rounded-2xl border border-dashed border-coffee-100 bg-coffee-50 p-5 text-sm text-coffee-700">No requests waiting.</p>}
            {queue.map(item => (
              <div key={item.id} className="swap-in flex items-center justify-between gap-4 rounded-2xl border border-coffee-100 bg-coffee-50/60 p-4">
                <div className="min-w-0"><p className="truncate font-semibold text-coffee-900">{item.title}</p><p className="truncate text-xs text-coffee-500">{item.artist ?? "Unknown artist"}</p></div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => void decide(item, "approved")} className="press hit rounded-full bg-green-600 px-4 py-2 text-sm font-bold text-white">Play</button>
                  <button type="button" onClick={() => void decide(item, "rejected")} className="press hit rounded-full border border-coffee-200 bg-white px-4 py-2 text-sm font-bold text-coffee-700">Remove</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
