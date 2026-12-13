// app/admin/shifts/page.tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Empty, Gate, PageHeader, Spinner } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import { peso } from "@/lib/format";

type Totals = { net: number; sales: number; refunds: number; paidIn: number; paidOut: number; count: number };
type Shift = { id: string; staffName: string; status: "open" | "closed"; openingFloat: number; clockIn?: string; clockOut?: string; closingCount?: number; expected: number; variance?: number; note?: string | null; totals: Totals };
type Entry = { id: string; type: string; amount: number; reason?: string | null; orderId?: string | null; createdAt?: string };
type Data = { current: Shift | null; recent: Shift[]; entries: Entry[]; all?: Shift[]; onDuty: { staffId: string; staffName: string }[] };

const when = (iso?: string) => iso ? new Date(iso).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
const LABEL: Record<string, string> = { sale: "Sale", refund: "Refund", extra: "Extra payment", paid_in: "Cash added", paid_out: "Cash taken out" };
const Money = ({ n, signed }: { n: number; signed?: boolean }) => <span className={`tabular-nums ${signed ? (n < 0 ? "text-red-700" : n > 0 ? "text-green-700" : "") : ""}`}>{signed && n > 0 ? "+" : ""}{peso(n)}</span>;

export default function ShiftsPage() { return <Gate need="staff" title="Staff access only"><Shifts /></Gate>; }

function Shifts() {
  const { call, isAdmin } = useAuth();
  const toast = useToast();
  const [d, setD] = useState<Data>();
  const [float, setFloat] = useState("");
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [mv, setMv] = useState<{ type: "paid_in" | "paid_out"; amount: string; reason: string }>({ type: "paid_out", amount: "", reason: "" });
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);

  const load = useCallback(async () => { try { setD(await call<Data>("/admin/shifts")); } catch (e) { toast(e instanceof Error ? e.message : "Could not load shifts", "err"); } }, [call, toast]);
  useEffect(() => { void load(); const t = setInterval(() => { void load(); }, 20_000); return () => clearInterval(t); }, [load]);

  async function act(body: Record<string, unknown>, ok: string) {
    setBusy(true);
    try { await call("/admin/shifts", { method: "POST", body: JSON.stringify(body) }); toast(ok); setFloat(""); setCounted(""); setNote(""); setMv(m => ({ ...m, amount: "", reason: "" })); setClosing(false); await load(); }
    catch (e) { toast(e instanceof Error ? e.message : "That did not work", "err"); }
    finally { setBusy(false); }
  }

  const cur = d?.current;
  const diff = cur && counted !== "" ? Math.round((Number(counted) - cur.expected) * 100) / 100 : null;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Staff" title={<>Shifts & <span className="text-grad">cash drawer</span></>}>Clock in with your starting cash, and count the drawer when you clock out.</PageHeader>
      {!d ? <div className="skeleton mt-8 h-48" /> : (
        <div className="mt-8 space-y-6">
          {!cur ? (
            <section className="card p-4 sm:p-6">
              <h2 className="font-display text-xl font-bold">Start your shift</h2>
              <p className="mt-1 text-sm text-coffee-600">Count the cash in the drawer and enter it as your opening float.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <input className="input !w-full sm:!w-56 tabular-nums" type="number" inputMode="decimal" min="0" placeholder="Opening cash ₱" value={float} onChange={e => setFloat(e.target.value)} aria-label="Opening cash" />
                <button className="btn-ember" disabled={busy || float === ""} onClick={() => void act({ action: "clockIn", openingFloat: Number(float) }, "Clocked in")}>{busy ? <Spinner className="h-4 w-4" /> : <><Icon name="clock" className="h-4 w-4" /> Clock in</>}</button>
              </div>
            </section>
          ) : (
            <>
              <section className="card overflow-hidden p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-xl font-bold">On shift since {when(cur.clockIn)}</h2><span className="chip bg-green-100 text-green-800">Open</span></div>
                <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {([["Opening cash", cur.openingFloat], ["Sales", cur.totals.sales], ["Refunds", -cur.totals.refunds], ["Expected in drawer", cur.expected]] as [string, number][]).map(([k, v]) => (
                    <div key={k} className="min-w-0 rounded-2xl bg-coffee-50 p-3"><dt className="truncate text-[11px] font-bold uppercase tracking-wide text-coffee-600">{k}</dt><dd className="mt-1 truncate font-display text-lg font-extrabold sm:text-xl"><Money n={v} signed={k === "Refunds"} /></dd></div>
                  ))}
                </dl>
                {cur.totals.paidIn > 0 || cur.totals.paidOut > 0 ? <p className="mt-3 text-sm text-coffee-600">Cash added {peso(cur.totals.paidIn)} · taken out {peso(cur.totals.paidOut)}</p> : null}
              </section>

              <section className="card p-4 sm:p-6">
                <h2 className="font-display text-xl font-bold">Cash added or taken out</h2>
                <p className="mt-1 text-sm text-coffee-600">For change from the safe, supplier payments, tips taken out and so on. Always write a reason.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <div className="flex rounded-2xl bg-coffee-100 p-1">{(["paid_out", "paid_in"] as const).map(t => <button key={t} type="button" aria-pressed={mv.type === t} onClick={() => setMv(m => ({ ...m, type: t }))} className={`min-h-10 rounded-xl px-4 text-sm font-bold ${mv.type === t ? "bg-white shadow-soft" : "text-coffee-600"}`}>{t === "paid_out" ? "Take out" : "Add"}</button>)}</div>
                  <input className="input !h-12 !w-32 tabular-nums" type="number" inputMode="decimal" min="0" placeholder="₱" value={mv.amount} onChange={e => setMv(m => ({ ...m, amount: e.target.value }))} aria-label="Amount" />
                  <input className="input !h-12 min-w-40 flex-1" maxLength={120} placeholder="Reason" value={mv.reason} onChange={e => setMv(m => ({ ...m, reason: e.target.value }))} aria-label="Reason" />
                  <button className="btn-primary" disabled={busy || !(Number(mv.amount) > 0) || mv.reason.trim().length < 2} onClick={() => void act({ action: "move", type: mv.type, amount: Number(mv.amount), reason: mv.reason }, "Saved")}>Save</button>
                </div>
              </section>

              <section className="card p-4 sm:p-6">
                <h2 className="font-display text-xl font-bold">Clock out</h2>
                {!closing ? <button className="btn-ghost mt-3" onClick={() => setClosing(true)}>Count the drawer and clock out</button> : (
                  <div className="mt-3">
                    <p className="text-sm text-coffee-600">Count all the cash in the drawer, then type the total.</p>
                    <div className="mt-3 flex flex-wrap gap-3">
                      <input className="input !w-full sm:!w-56 tabular-nums" type="number" inputMode="decimal" min="0" placeholder="Counted cash ₱" value={counted} onChange={e => setCounted(e.target.value)} aria-label="Counted cash" autoFocus />
                      <input className="input min-w-40 flex-1" maxLength={200} placeholder="Note (optional)" value={note} onChange={e => setNote(e.target.value)} aria-label="Note" />
                    </div>
                    <AnimatePresence>{diff !== null && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className={`mt-3 rounded-xl px-4 py-2.5 text-sm font-bold ${diff === 0 ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-900"}`}>{diff === 0 ? "The drawer matches." : diff > 0 ? `Over by ${peso(diff)}` : `Short by ${peso(-diff)}`} (expected {peso(cur.expected)})</motion.p>}</AnimatePresence>
                    <div className="mt-4 flex gap-2"><button className="btn-ember" disabled={busy || counted === ""} onClick={() => void act({ action: "clockOut", closingCount: Number(counted), note: note || undefined }, "Clocked out")}>{busy ? <Spinner className="h-4 w-4" /> : "Clock out"}</button><button className="btn-ghost" onClick={() => setClosing(false)}>Cancel</button></div>
                  </div>
                )}
              </section>

              <section className="card p-4 sm:p-6">
                <h2 className="font-display text-xl font-bold">This shift</h2>
                {!d.entries.length ? <p className="mt-3 text-sm text-coffee-500">No cash movements yet.</p> : (
                  <ul className="mt-3 divide-y divide-coffee-100">{d.entries.map(e => <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm"><span className="min-w-0 flex-1"><b>{LABEL[e.type] ?? e.type}</b>{e.reason && <span className="text-coffee-600"> · {e.reason}</span>}<span className="block text-xs text-coffee-500">{when(e.createdAt)}{e.orderId ? ` · order #${e.orderId.slice(0, 6).toUpperCase()}` : ""}</span></span><b><Money n={e.amount} signed /></b></li>)}</ul>
                )}
              </section>
            </>
          )}

          <section className="card p-4 sm:p-6">
            <h2 className="font-display text-xl font-bold">{isAdmin ? "All recent shifts" : "My recent shifts"}</h2>
            {!(isAdmin ? d.all : d.recent)?.length ? <div className="mt-3"><Empty icon="clock" title="No shifts yet">Closed shifts appear here.</Empty></div> : (
              <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[34rem] text-left text-sm"><thead className="text-xs uppercase tracking-wide text-coffee-600"><tr><th className="py-2 pr-3">Who</th><th className="pr-3">In</th><th className="pr-3">Out</th><th className="pr-3 text-right">Expected</th><th className="pr-3 text-right">Counted</th><th className="text-right">Variance</th></tr></thead>
                <tbody className="divide-y divide-coffee-100">{(isAdmin ? d.all! : d.recent).map(s => <tr key={s.id}><td className="py-2.5 pr-3 font-bold">{s.staffName}</td><td className="pr-3">{when(s.clockIn)}</td><td className="pr-3">{s.status === "open" ? <span className="chip bg-green-100 text-green-800">On shift</span> : when(s.clockOut)}</td><td className="pr-3 text-right"><Money n={s.expected} /></td><td className="pr-3 text-right">{s.closingCount !== undefined ? <Money n={s.closingCount} /> : "—"}</td><td className="text-right font-bold">{s.variance !== undefined ? <Money n={s.variance} signed /> : "—"}</td></tr>)}</tbody></table></div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
