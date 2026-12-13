// app/admin/schedule/page.tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Gate, PageHeader, Spinner } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import DatePicker from "@/components/date-picker";
import { niceDate, niceTime } from "@/lib/format";
import { DAY_NAMES, weekday } from "@/lib/hours";
import { todayManila } from "@/lib/time";

type Shift = { id: string; date: string; staffId: string; staffName: string; start: string; end: string; role?: string; note?: string };
type Off = { id: string; staffId: string; staffName: string; startDate: string; endDate: string; reason?: string; status: "pending" | "approved" | "declined" };
type Data = { shifts: Shift[]; timeOff: Off[]; me: string };
type Member = { uid: string; name: string; email: string };

const add = (d: string, n: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
const mondayOf = (d: string) => add(d, -((weekday(d) + 6) % 7));
const ROLES = ["Cashier", "Barista", "Floor", "Kitchen", "Opener", "Closer"] as const;
const label = (m: Member) => m.name || m.email.split("@")[0];

export default function SchedulePage() { return <Gate need="staff" title="Staff access only"><Schedule /></Gate>; }

function Schedule() {
  const { call, isAdmin } = useAuth();
  const toast = useToast();
  const today = todayManila();
  const [week, setWeek] = useState(mondayOf(today));
  const [d, setD] = useState<Data>();
  const [team, setTeam] = useState<Member[]>([]);
  const [busy, setBusy] = useState("");
  const [f, setF] = useState({ staffId: "", date: today, start: "07:00", end: "15:00", role: "", note: "" });
  const [req, setReq] = useState({ startDate: "", endDate: "", reason: "" });
  const [showForm, setShowForm] = useState(false);
  const [showReq, setShowReq] = useState(false);

  const load = useCallback(async () => {
    try { setD(await call<Data>(`/admin/schedule?from=${week}&to=${add(week, 6)}`)); } catch (e) { toast(e instanceof Error ? e.message : "Could not load the schedule", "err"); }
  }, [call, toast, week]);
  useEffect(() => { setD(undefined); void load(); }, [load]);
  useEffect(() => { if (isAdmin) void call<Member[]>("/admin/team").then(setTeam).catch(() => {}); }, [call, isAdmin]);

  async function run(key: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(key);
    try { await fn(); toast(ok); await load(); } catch (e) { toast(e instanceof Error ? e.message : "That did not work", "err"); }
    finally { setBusy(""); }
  }
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => add(week, i)), [week]);
  const offOn = (date: string) => (d?.timeOff ?? []).filter(t => t.status === "approved" && t.startDate <= date && t.endDate >= date);
  const pending = (d?.timeOff ?? []).filter(t => t.status === "pending");
  const mine = (d?.timeOff ?? []).filter(t => t.staffId === d?.me);
  const chosen = team.find(m => m.uid === f.staffId);

  return (
    <main className="mx-auto max-w-4xl overflow-x-clip px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Team" title={<>Schedule & <span className="text-grad">time off</span></>}>See who works when. Request time off, and the owner will approve it.</PageHeader>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Previous week" className="grid h-11 w-11 place-items-center rounded-full border border-coffee-200 bg-white text-lg active:scale-90" onClick={() => setWeek(w => add(w, -7))}>‹</button>
        <p className="min-w-0 flex-1 text-center font-display text-lg font-bold sm:flex-none sm:px-4">{niceDate(week)} – {niceDate(add(week, 6))}</p>
        <button type="button" aria-label="Next week" className="grid h-11 w-11 place-items-center rounded-full border border-coffee-200 bg-white text-lg active:scale-90" onClick={() => setWeek(w => add(w, 7))}>›</button>
        {week !== mondayOf(today) && <button type="button" className="btn-ghost btn-sm" onClick={() => setWeek(mondayOf(today))}>This week</button>}
        <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
          <button type="button" className="btn-ghost flex-1 bg-white sm:flex-none" onClick={() => { setShowReq(v => !v); setShowForm(false); }}>Request time off</button>
          {isAdmin && <button type="button" className="btn-primary flex-1 sm:flex-none" onClick={() => { setShowForm(v => !v); setShowReq(false); }}><Icon name="plus" className="h-4 w-4" /> Add shift</button>}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {showReq && (
          <motion.section key="req" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="card mt-4 grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
              <div><p className="mb-1.5 text-sm font-bold">First day off</p><DatePicker value={req.startDate} onChange={v => setReq(r => ({ ...r, startDate: v, endDate: r.endDate && r.endDate < v ? v : r.endDate }))} min={today} max={add(today, 365)} label="First day off" /></div>
              <div><p className="mb-1.5 text-sm font-bold">Last day off</p><DatePicker value={req.endDate} onChange={v => setReq(r => ({ ...r, endDate: v }))} min={req.startDate || today} max={add(today, 365)} label="Last day off" placeholder="Same day" /></div>
              <input className="input sm:col-span-2" maxLength={120} placeholder="Reason (optional)" value={req.reason} onChange={e => setReq(r => ({ ...r, reason: e.target.value }))} aria-label="Reason" />
              <button type="button" className="btn-ember sm:col-span-2" disabled={!req.startDate || busy === "req"} onClick={() => void run("req", async () => { await call("/admin/timeoff", { method: "POST", body: JSON.stringify({ startDate: req.startDate, endDate: req.endDate || req.startDate, reason: req.reason || undefined }) }); setReq({ startDate: "", endDate: "", reason: "" }); setShowReq(false); }, isAdmin ? "Time off saved" : "Request sent")}>{busy === "req" ? <Spinner className="h-4 w-4" /> : "Send request"}</button>
            </div>
          </motion.section>
        )}
        {showForm && isAdmin && (
          <motion.section key="form" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="card mt-4 grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
              <label className="block text-sm font-bold">Who<select className="input mt-1.5" value={f.staffId} onChange={e => setF(x => ({ ...x, staffId: e.target.value }))}><option value="">Choose a team member…</option>{team.map(m => <option key={m.uid} value={m.uid}>{label(m)}</option>)}</select></label>
              <div><p className="mb-1.5 text-sm font-bold">Date</p><DatePicker value={f.date} onChange={v => setF(x => ({ ...x, date: v }))} min={today} max={add(today, 365)} label="Shift date" /></div>
              <label className="block text-sm font-bold">Starts<input type="time" className="input mt-1.5 tabular-nums" value={f.start} onChange={e => setF(x => ({ ...x, start: e.target.value }))} /></label>
              <label className="block text-sm font-bold">Ends<input type="time" className="input mt-1.5 tabular-nums" value={f.end} onChange={e => setF(x => ({ ...x, end: e.target.value }))} /></label>
              <label className="block text-sm font-bold">Role<select className="input mt-1.5" value={f.role} onChange={e => setF(x => ({ ...x, role: e.target.value }))}><option value="">No role</option>{ROLES.map(r => <option key={r}>{r}</option>)}</select></label>
              <label className="block text-sm font-bold">Note<input className="input mt-1.5" maxLength={80} value={f.note} onChange={e => setF(x => ({ ...x, note: e.target.value }))} /></label>
              <button type="button" className="btn-ember sm:col-span-2" disabled={!chosen || busy === "add"} onClick={() => void run("add", () => call("/admin/schedule", { method: "POST", body: JSON.stringify({ action: "add", date: f.date, staffId: chosen!.uid, staffName: label(chosen!), start: f.start, end: f.end, role: f.role || undefined, note: f.note || undefined }) }), "Shift added")}>{busy === "add" ? <Spinner className="h-4 w-4" /> : "Add shift"}</button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {isAdmin && pending.length > 0 && (
        <section className="card mt-5 p-4 sm:p-5" aria-label="Time-off requests">
          <h2 className="font-display text-lg font-bold">Waiting for your decision</h2>
          <ul className="mt-3 space-y-2">{pending.map(t => (
            <li key={t.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-amber-50 px-3 py-2.5">
              <span className="min-w-0 flex-1 text-sm"><b>{t.staffName}</b> · {niceDate(t.startDate)}{t.endDate !== t.startDate ? ` – ${niceDate(t.endDate)}` : ""}{t.reason ? <span className="text-coffee-600"> · {t.reason}</span> : null}</span>
              <button className="btn-primary btn-sm" disabled={!!busy} onClick={() => void run(`a${t.id}`, () => call("/admin/timeoff", { method: "PATCH", body: JSON.stringify({ id: t.id, status: "approved" }) }), "Approved")}>Approve</button>
              <button className="btn-ghost btn-sm" disabled={!!busy} onClick={() => void run(`d${t.id}`, () => call("/admin/timeoff", { method: "PATCH", body: JSON.stringify({ id: t.id, status: "declined" }) }), "Declined")}>Decline</button>
            </li>))}</ul>
        </section>
      )}

      {!d ? <div className="skeleton mt-5 h-64" /> : (
        <div className="mt-5 space-y-3">
          {days.map(date => {
            const list = d.shifts.filter(s => s.date === date), off = offOn(date), isToday = date === today;
            return (
              <motion.section key={date} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`card p-4 ${isToday ? "ring-2 ring-ember-500" : ""}`} aria-label={niceDate(date)}>
                <div className="flex items-center justify-between gap-2"><h2 className="font-display text-base font-bold sm:text-lg">{DAY_NAMES[weekday(date)]} <span className="font-normal text-coffee-600">{niceDate(date)}</span></h2>{isToday && <span className="chip bg-ember-500 text-white">Today</span>}</div>
                <ul className="mt-2 space-y-1.5">
                  {list.map(s => (
                    <li key={s.id} className={`flex min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-sm ${s.staffId === d.me ? "bg-orange-100" : "bg-coffee-50"}`}>
                      <span className="min-w-0 flex-1 truncate"><b>{s.staffName}</b>{s.role && <span className="ml-2 chip bg-white text-coffee-700">{s.role}</span>}{s.note && <span className="text-coffee-600"> · {s.note}</span>}</span>
                      <span className="shrink-0 tabular-nums text-coffee-700">{niceTime(s.start)}–{niceTime(s.end)}</span>
                      {isAdmin && <button type="button" aria-label={`Remove ${s.staffName}'s shift`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-coffee-200 hover:border-red-400 hover:text-red-600" onClick={() => void run(`x${s.id}`, () => call(`/admin/schedule?id=${s.id}`, { method: "DELETE" }), "Shift removed")}><Icon name="x" className="h-4 w-4" /></button>}
                    </li>
                  ))}
                  {off.map(t => <li key={t.id} className="rounded-xl bg-coffee-100 px-3 py-2 text-sm text-coffee-700"><b>{t.staffName}</b> is off{t.reason ? ` · ${t.reason}` : ""}</li>)}
                  {!list.length && !off.length && <li className="px-1 text-sm text-coffee-500">Nobody scheduled.</li>}
                </ul>
              </motion.section>
            );
          })}
          {isAdmin && <button type="button" className="btn-ghost w-full bg-white" disabled={busy === "copy"} onClick={() => void run("copy", async () => { const r = await call<{ copied: number; skipped: number }>("/admin/schedule", { method: "POST", body: JSON.stringify({ action: "copyWeek", from: week }) }); toast(`Copied ${r.copied} shifts to next week${r.skipped ? `, ${r.skipped} skipped (time off)` : ""}`, "info"); setWeek(w => add(w, 7)); }, "Done")}>{busy === "copy" ? <Spinner className="h-4 w-4" /> : "Copy this week to next week"}</button>}
        </div>
      )}

      <section className="card mt-8 p-4 sm:p-5" aria-label="My time off">
        <h2 className="font-display text-lg font-bold">My time off</h2>
        {!mine.length ? <p className="mt-2 text-sm text-coffee-600">No requests in this period.</p> : (
          <ul className="mt-2 space-y-2">{mine.map(t => <li key={t.id} className="flex items-center gap-3 rounded-2xl bg-coffee-50 px-3 py-2.5 text-sm"><span className="min-w-0 flex-1 truncate">{niceDate(t.startDate)}{t.endDate !== t.startDate ? ` – ${niceDate(t.endDate)}` : ""}{t.reason ? ` · ${t.reason}` : ""}</span><span className={`chip ${t.status === "approved" ? "bg-green-100 text-green-800" : t.status === "declined" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-900"}`}>{t.status}</span>{t.status !== "declined" && <button type="button" className="btn-ghost btn-sm" onClick={() => void run(`w${t.id}`, () => call(`/admin/timeoff?id=${t.id}`, { method: "DELETE" }), "Withdrawn")}>Withdraw</button>}</li>)}</ul>
        )}
      </section>
    </main>
  );
}
