// app/admin/analytics/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Empty, Gate, PageHeader } from "@/components/ui";
import { Icon, type IconName } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import { peso } from "@/lib/format";
import type { Analytics } from "@/lib/analytics";

export default function AnalyticsPage() { return <Gate need="admin" title="Owner access only"><Report /></Gate>; }

const RANGES = [7, 30, 90] as const;
const shortDay = (iso: string) => new Date(`${iso}T00:00:00+08:00`).toLocaleDateString("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" });
const hourLabel = (h: number) => `${((h + 11) % 12) + 1}${h >= 12 ? "pm" : "am"}`;

function Stat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return <div className="card flex min-w-0 items-center gap-3 overflow-hidden p-4 sm:gap-4 sm:p-5"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-orange-100 text-ember-600 sm:h-12 sm:w-12"><Icon name={icon} className="h-6 w-6" /></span><div className="min-w-0"><p className="truncate text-[11px] font-bold uppercase tracking-wide text-coffee-600 sm:text-xs">{label}</p><p className="truncate font-display text-[clamp(1.25rem,5.5vw,1.5rem)] font-bold tabular-nums">{value}</p></div></div>;
}

function Report() {
  const { call } = useAuth();
  const toast = useToast();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [data, setData] = useState<Analytics>();

  useEffect(() => {
    let live = true; setData(undefined);
    call<Analytics>(`/admin/analytics?days=${days}`).then(d => live && setData(d)).catch(e => { if (live) toast(e instanceof Error ? e.message : "Could not load the report", "err"); });
    return () => { live = false; };
  }, [days, call, toast]);

  const max = useMemo(() => Math.max(1, ...(data?.days.map(d => d.revenue) ?? [1])), [data]);
  const maxHour = useMemo(() => Math.max(1, ...(data?.hours ?? [1])), [data]);
  const busiest = data ? data.hours.indexOf(Math.max(...data.hours)) : 0;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Owner report" title={<>Sales & <span className="text-grad">orders</span></>} right={
        <div role="group" aria-label="Date range" className="flex rounded-2xl bg-coffee-100 p-1">
          {RANGES.map(r => <button key={r} type="button" aria-pressed={days === r} onClick={() => setDays(r)} className={`min-h-10 rounded-xl px-4 text-sm font-bold ${days === r ? "bg-coffee-900 text-white" : "text-coffee-700"}`}>{r} days</button>)}
        </div>}>Only paid orders count as sales. Times are cafe time (Manila).</PageHeader>

      {!data && <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-24" />)}</div>}
      {data && (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon="cash" label="Revenue" value={peso(data.totals.revenue)} />
            <Stat icon="receipt" label="Paid orders" value={String(data.totals.orders)} />
            <Stat icon="trend" label="Average order" value={peso(data.totals.average)} />
            <Stat icon="ban" label="Voided" value={String(data.totals.cancelled)} />
          </div>

          <section className="card mt-6 p-4 sm:p-6" aria-label="Revenue by day">
            <h2 className="font-display text-xl font-bold">Revenue per day</h2>
            {data.totals.orders === 0 ? <div className="mt-4"><Empty icon="chart" title="No sales in this range">Paid orders will show up here.</Empty></div> : (
              <>
                <div className="mt-6 flex h-52 items-end gap-[3px]" aria-hidden>
                  {data.days.map(d => (
                    <div key={d.date} className="group relative flex h-full flex-1 items-end">
                      <motion.div initial={{ height: 0 }} animate={{ height: `${(d.revenue / max) * 100}%` }} transition={{ duration: 0.5 }} className="w-full min-h-[2px] rounded-t-md bg-gradient-to-t from-ember-600 to-ember-400" />
                      <span className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-coffee-900 px-2 py-1 text-xs font-bold text-white group-hover:block">{shortDay(d.date)} · {peso(d.revenue)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex justify-between text-xs text-coffee-600" aria-hidden><span>{shortDay(data.days[0].date)}</span><span>{shortDay(data.days[data.days.length - 1].date)}</span></div>
                <table className="sr-only"><caption>Revenue and orders per day</caption><thead><tr><th>Day</th><th>Revenue</th><th>Orders</th></tr></thead><tbody>{data.days.map(d => <tr key={d.date}><td>{shortDay(d.date)}</td><td>{peso(d.revenue)}</td><td>{d.orders}</td></tr>)}</tbody></table>
              </>
            )}
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="card p-4 sm:p-6" aria-label="Best sellers">
              <h2 className="font-display text-xl font-bold">Best sellers</h2>
              {!data.topItems.length ? <p className="mt-4 text-sm text-coffee-600">No items sold yet.</p> : (
                <ol className="mt-4 space-y-3">
                  {data.topItems.map((t, i) => (
                    <li key={t.name} className="flex items-center gap-3"><span className="w-5 text-center font-display text-lg font-bold text-coffee-300">{i + 1}</span><div className="min-w-0 flex-1"><p className="truncate font-bold">{t.name}</p><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-coffee-100"><div className="h-full rounded-full bg-ember-500" style={{ width: `${(t.quantity / data.topItems[0].quantity) * 100}%` }} /></div></div><div className="text-right text-sm"><p className="font-bold tabular-nums">{t.quantity} sold</p><p className="text-coffee-600 tabular-nums">{peso(t.revenue)}</p></div></li>
                  ))}
                </ol>
              )}
            </section>

            <section className="card p-4 sm:p-6" aria-label="Busy hours">
              <h2 className="font-display text-xl font-bold">Busy hours</h2>
              {data.totals.orders > 0 && <p className="mt-1 text-sm text-coffee-600">Busiest around <b>{hourLabel(busiest)}</b>.</p>}
              <div className="mt-5" aria-hidden>
                <div className="flex h-32 items-end gap-[3px] border-b border-coffee-100 sm:gap-1.5">
                  {data.hours.map((n, h) => h >= 6 && h <= 21 ? (
                    <div key={h} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                      {n > 0 && h === busiest && <span className="mb-1 text-[10px] font-bold text-ember-600">{n}</span>}
                      <motion.div className="w-full rounded-t-md" initial={{ height: 0 }} animate={{ height: n > 0 ? `${Math.max(6, (n / Math.max(1, maxHour)) * 100)}%` : 2 }} transition={{ duration: 0.6, delay: (h - 6) * 0.03, ease: [0.22, 1, 0.36, 1] }} style={{ opacity: n > 0 ? (h === busiest ? 1 : 0.6) : 0.2, background: h === busiest && n > 0 ? "#f97316" : "#6b4423" }} />
                    </div>
                  ) : null)}
                </div>
                <div className="mt-1.5 flex gap-[3px] sm:gap-1.5">
                  {data.hours.map((_, h) => h >= 6 && h <= 21 ? <span key={h} className="min-w-0 flex-1 text-center text-[9px] leading-tight text-coffee-600 sm:text-[10px]">{h % 3 === 0 ? hourLabel(h).replace(" ", "") : ""}</span> : null)}
                </div>
              </div>
              <table className="sr-only"><caption>Paid orders by hour</caption><thead><tr><th>Hour</th><th>Orders</th></tr></thead><tbody>{data.hours.map((n, h) => n ? <tr key={h}><td>{hourLabel(h)}</td><td>{n}</td></tr> : null)}</tbody></table>
            </section>
          </div>
        </>
      )}
    </main>
  );
}
