// app/floor/page.tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Empty, Gate, PageHeader, Spinner } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import { useSettings } from "@/components/use-settings";
import FloorMap, { type TableRow } from "@/components/floor-map";
import { niceTime } from "@/lib/format";
import type { Reservation } from "@/lib/types";

type Wait = { id: string; name: string; phone?: string; partySize: number; status: "waiting" | "notified"; createdAt?: string };
const mins = (iso?: string) => (iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)) : 0);

export default function FloorPage() { return <Gate need="staff" title="Staff access only"><Floor /></Gate>; }

function Floor() {
  const { call } = useAuth();
  const toast = useToast();
  const { settings } = useSettings();
  const [tables, setTables] = useState<TableRow[]>();
  const [wait, setWait] = useState<Wait[]>([]);
  const [res, setRes] = useState<Reservation[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [walk, setWalk] = useState({ name: "", size: "2" });
  const [add, setAdd] = useState({ name: "", phone: "", size: "2" });
  const [, tick] = useState(0);

  const load = useCallback(async () => {
    const [t, w, o] = await Promise.allSettled([call<TableRow[]>("/admin/tables"), call<Wait[]>("/admin/waitlist"), call<{ reservations: Reservation[] }>("/admin/overview")]);
    if (t.status === "fulfilled") setTables(t.value); else toast("Could not load tables", "err");
    if (w.status === "fulfilled") setWait(w.value);
    if (o.status === "fulfilled") setRes(o.value.reservations);
  }, [call, toast]);
  useEffect(() => { void load(); const t = setInterval(() => { void load(); tick(x => x + 1); }, 12_000); return () => clearInterval(t); }, [load]);

  async function run(key: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(key);
    try { await fn(); toast(ok); await load(); } catch (e) { toast(e instanceof Error ? e.message : "That did not work", "err"); }
    finally { setBusy(""); }
  }
  const seat = (id: string, body: Record<string, unknown>) => run(`seat${id}`, () => call(`/admin/tables/${id}`, { method: "POST", body: JSON.stringify({ action: "seat", ...body }) }), "Seated");
  const free = (id: string) => run(`free${id}`, () => call(`/admin/tables/${id}`, { method: "POST", body: JSON.stringify({ action: "free" }) }), "Table is free");

  const cur = tables?.find(t => t.id === sel) ?? null;
  const toSeat = useMemo(() => res.filter(r => r.status === "pending" || r.status === "confirmed").sort((a, b) => a.time.localeCompare(b.time)), [res]);
  const total = tables?.filter(t => t.active).length ?? 0, taken = tables?.filter(t => t.active && t.status === "occupied").length ?? 0;

  return (
    <main className="mx-auto max-w-6xl overflow-x-clip px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Front of house" title={<>Floor & <span className="text-grad">waitlist</span></>}>See which tables are free, seat reservations and waiting parties, and free tables when guests leave.</PageHeader>
      {!tables ? <div className="skeleton mt-8 h-72" /> : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section aria-label="Tables" className="min-w-0">
            <div className="mb-3 flex items-center justify-between gap-3"><p className="text-sm font-bold">{taken} of {total} tables taken</p><span className="flex items-center gap-3 text-xs text-coffee-600"><span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-green-200" />Free</span><span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-ember-500" />Taken</span></span></div>
            {settings.features.tableMap ? <FloorMap tables={tables} selectedId={sel} onSelect={t => setSel(t.id)} /> : <Empty icon="dashboard" title="Table map is off">The owner switched it off in Cafe settings.</Empty>}
            {!tables.length && <p className="mt-3 text-sm text-coffee-600">The owner can add tables in <Link className="underline" href="/admin/tables">Admin → Floor plan</Link>.</p>}

            <AnimatePresence mode="wait">
              {cur && (
                <motion.div key={cur.id + cur.status} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} className="card mt-4 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3"><h2 className="font-display text-xl font-bold">{cur.name} <span className="text-sm font-normal text-coffee-600">· {cur.seats} seats</span></h2><button type="button" aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full border border-coffee-200" onClick={() => setSel(null)}><Icon name="x" className="h-4 w-4" /></button></div>
                  {cur.status === "occupied" ? (
                    <div className="mt-3">
                      <p className="text-sm"><b>{cur.partyName}</b> · party of {cur.partySize}{cur.seatedAt ? ` · seated ${mins(new Date(cur.seatedAt).toISOString())} min ago` : ""}</p>
                      <div className="mt-3 flex flex-wrap gap-2"><button className="btn-ember" disabled={!!busy} onClick={() => void free(cur.id)}>{busy === `free${cur.id}` ? <Spinner className="h-4 w-4" /> : "Guests left: free table"}</button><Link className="btn-ghost" href="/pos">Take payment</Link></div>
                    </div>
                  ) : !cur.active ? <p className="mt-3 text-sm text-coffee-600">This table is switched off.</p> : (
                    <div className="mt-3 space-y-4">
                      {toSeat.length > 0 && <div><p className="text-xs font-bold uppercase tracking-wider text-coffee-600">Reservations today</p><ul className="mt-2 space-y-2">{toSeat.map(r => <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-coffee-50 px-3 py-2.5"><span className="min-w-0 flex-1 truncate text-sm"><b>{niceTime(r.time)}</b> · {r.name} · {r.partySize}{r.partySize > cur.seats && <span className="ml-1 text-xs text-amber-700"> (too many for {cur.seats})</span>}</span><button className="btn-primary btn-sm shrink-0" disabled={!!busy} onClick={() => void seat(cur.id, { reservationId: r.id })}>Seat</button></li>)}</ul></div>}
                      {wait.length > 0 && <div><p className="text-xs font-bold uppercase tracking-wider text-coffee-600">Waiting now</p><ul className="mt-2 space-y-2">{wait.map(w => <li key={w.id} className="flex items-center gap-3 rounded-2xl bg-coffee-50 px-3 py-2.5"><span className="min-w-0 flex-1 truncate text-sm"><b>{w.name}</b> · {w.partySize}{w.partySize > cur.seats && <span className="ml-1 text-xs text-amber-700"> (too many)</span>}</span><button className="btn-primary btn-sm shrink-0" disabled={!!busy} onClick={() => void seat(cur.id, { waitlistId: w.id })}>Seat</button></li>)}</ul></div>}
                      <div><p className="text-xs font-bold uppercase tracking-wider text-coffee-600">Walk-in</p><div className="mt-2 flex flex-wrap gap-2"><input className="input !h-12 min-w-32 flex-1" placeholder="Name (optional)" maxLength={60} value={walk.name} onChange={e => setWalk(w => ({ ...w, name: e.target.value }))} aria-label="Walk-in name" /><input className="input !h-12 !w-20 tabular-nums" type="number" inputMode="numeric" min={1} max={100} value={walk.size} onChange={e => setWalk(w => ({ ...w, size: e.target.value }))} aria-label="Guests" /><button className="btn-primary" disabled={!!busy} onClick={() => void seat(cur.id, { name: walk.name || "Walk-in", partySize: Math.max(1, Number(walk.size) || 1) })}>Seat</button></div></div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          <section aria-label="Waitlist" className="min-w-0">
            <div className="flex items-center justify-between"><h2 className="font-display text-2xl font-bold">Waitlist</h2><span className="chip bg-coffee-900 text-white">{wait.length}</span></div>
            {!settings.features.waitlist && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">Online waitlist is off. You can still add guests by hand.</p>}
            <ul className="mt-4 space-y-2.5 overflow-x-clip">
              <AnimatePresence initial={false}>
                {wait.map((w, i) => (
                  <motion.li key={w.id} layout="position" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="card flex min-w-0 items-center gap-3 p-3">
                    <span className="w-6 shrink-0 text-center font-display text-lg font-bold text-coffee-300">{i + 1}</span>
                    <div className="min-w-0 flex-1"><p className="truncate font-bold">{w.name} <span className="font-normal text-coffee-600">· {w.partySize}</span></p><p className="truncate text-xs text-coffee-600">{mins(w.createdAt)} min{w.phone ? ` · ${w.phone}` : ""}{w.status === "notified" ? " · notified" : ""}</p></div>
                    <button className="btn-ghost btn-sm shrink-0" disabled={!!busy || w.status === "notified"} onClick={() => void run(`n${w.id}`, () => call("/admin/waitlist", { method: "PATCH", body: JSON.stringify({ id: w.id, status: "notified" }) }), "Marked as notified")}>{w.status === "notified" ? "Notified" : "Notify"}</button>
                    <button aria-label={`Remove ${w.name}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-coffee-200 hover:border-red-400 hover:text-red-600" onClick={() => void run(`x${w.id}`, () => call("/admin/waitlist", { method: "PATCH", body: JSON.stringify({ id: w.id, status: "left" }) }), "Removed")}><Icon name="x" className="h-4 w-4" /></button>
                  </motion.li>
                ))}
              </AnimatePresence>
              {!wait.length && <li><Empty icon="clock" title="Nobody is waiting">Guests who join from the Waitlist page appear here.</Empty></li>}
            </ul>
            <div className="card mt-4 p-4"><p className="text-sm font-bold">Add a party by hand</p><div className="mt-2 flex flex-wrap gap-2"><input className="input !h-12 min-w-32 flex-1" placeholder="Name" maxLength={60} value={add.name} onChange={e => setAdd(a => ({ ...a, name: e.target.value }))} aria-label="Name" /><input className="input !h-12 !w-20 tabular-nums" type="number" inputMode="numeric" min={1} max={100} value={add.size} onChange={e => setAdd(a => ({ ...a, size: e.target.value }))} aria-label="Guests" /><button className="btn-primary" disabled={!add.name.trim() || !!busy} onClick={() => void run("add", async () => { await call("/admin/waitlist", { method: "POST", body: JSON.stringify({ name: add.name, phone: add.phone, partySize: Math.max(1, Number(add.size) || 1) }) }); setAdd({ name: "", phone: "", size: "2" }); }, "Added to the list")}>Add</button></div></div>
          </section>
        </div>
      )}
    </main>
  );
}
