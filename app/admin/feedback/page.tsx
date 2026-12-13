// app/admin/feedback/page.tsx
"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Empty, Gate, PageHeader } from "@/components/ui";
import { useAuth, useToast } from "@/components/providers";

type Row = { id: string; rating: number; comment: string; cashierName: string | null; baristaName: string | null; items: string[]; createdAt: string };
type Data = { count: number; average: number; distribution: number[]; baristas: { name: string; count: number; average: number }[]; cashiers: { name: string; count: number; average: number }[]; recent: Row[] };
const Stars = ({ n }: { n: number }) => <span aria-label={`${n} out of 5`} className="text-amber-400">{"★".repeat(n)}<span className="text-coffee-200">{"★".repeat(5 - n)}</span></span>;

export default function FeedbackAdmin() { return <Gate need="admin" title="Owner access only"><View /></Gate>; }

function View() {
  const { call } = useAuth();
  const toast = useToast();
  const [d, setD] = useState<Data>();
  useEffect(() => { void call<Data>("/admin/feedback").then(setD).catch(e => toast(e instanceof Error ? e.message : "Could not load", "err")); }, [call, toast]);
  const max = Math.max(1, ...(d?.distribution ?? [1]));
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Owner" title={<>Customer <span className="text-grad">feedback</span></>}>Ratings from the link on receipts. Averages by barista and cashier help with coaching.</PageHeader>
      {!d ? <div className="skeleton mt-8 h-48" /> : !d.count ? <div className="mt-8"><Empty icon="star" title="No feedback yet">Ratings appear here after customers scan or open the link on their receipt.</Empty></div> : (
        <div className="mt-8 space-y-6">
          <section className="card grid gap-6 p-4 sm:grid-cols-[auto_1fr] sm:p-6">
            <div className="text-center sm:pr-6"><p className="font-display text-6xl font-extrabold tabular-nums">{d.average.toFixed(1)}</p><Stars n={Math.round(d.average)} /><p className="mt-1 text-sm text-coffee-600">{d.count} ratings</p></div>
            <ul className="space-y-1.5">{[5, 4, 3, 2, 1].map(n => <li key={n} className="flex items-center gap-3 text-sm"><span className="w-6 shrink-0 tabular-nums">{n}★</span><span className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-coffee-100"><motion.span className="block h-full rounded-full bg-amber-400" initial={{ width: 0 }} animate={{ width: `${(d.distribution[n - 1] / max) * 100}%` }} transition={{ duration: 0.6 }} /></span><span className="w-8 shrink-0 text-right tabular-nums text-coffee-600">{d.distribution[n - 1]}</span></li>)}</ul>
          </section>
          <div className="grid gap-6 sm:grid-cols-2">
            {([["By barista", d.baristas], ["By cashier", d.cashiers]] as const).map(([title, rows]) => <section key={title} className="card p-4 sm:p-5"><h2 className="font-display text-lg font-bold">{title}</h2>{!rows.length ? <p className="mt-2 text-sm text-coffee-600">No data yet.</p> : <ul className="mt-2 divide-y divide-coffee-100">{rows.map(r => <li key={r.name} className="flex items-center gap-3 py-2 text-sm"><span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span><span className="text-coffee-600">{r.count}</span><b className="w-10 text-right tabular-nums">{r.average.toFixed(1)}</b></li>)}</ul>}</section>)}
          </div>
          <section className="card p-4 sm:p-6"><h2 className="font-display text-xl font-bold">Latest comments</h2>
            <ul className="mt-3 divide-y divide-coffee-100">{d.recent.filter(r => r.comment).slice(0, 30).map(r => <li key={r.id} className="py-3"><div className="flex items-center justify-between gap-3"><Stars n={r.rating} /><span className="text-xs text-coffee-500">{new Date(r.createdAt).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}</span></div><p className="mt-1 text-sm">{r.comment}</p><p className="mt-1 truncate text-xs text-coffee-500">{r.items.join(", ")}{r.baristaName ? ` · barista ${r.baristaName}` : ""}</p></li>)}{!d.recent.some(r => r.comment) && <li className="py-3 text-sm text-coffee-600">No written comments yet.</li>}</ul>
          </section>
        </div>
      )}
    </main>
  );
}
