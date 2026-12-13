// app/kitchen/page.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Empty, Gate, PageHeader, Spinner } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import { shortId } from "@/lib/orders";
import type { Order } from "@/lib/types";

export default function KitchenPage() { return <Gate need="staff"><Kitchen /></Gate>; }

const minutesAgo = (iso?: string) => iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)) : 0;

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx(), osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.value = 880; gain.gain.value = 0.08; osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.18); osc.onended = () => void ctx.close();
  } catch { /* sound is optional */ }
}

function Kitchen() {
  const { call } = useAuth();
  const toast = useToast();
  const [orders, setOrders] = useState<Order[]>();
  const [busy, setBusy] = useState("");
  const [sound, setSound] = useState(false);
  const [, setTick] = useState(0);
  const seen = useRef<Set<string> | null>(null);
  const soundRef = useRef(false);
  useEffect(() => { soundRef.current = sound; }, [sound]);

  const load = useCallback(async () => {
    try {
      const rows = await call<Order[]>("/admin/orders");
      setOrders(rows);
      const ids = new Set(rows.map(o => o.id));
      if (seen.current && [...ids].some(id => !seen.current!.has(id)) && soundRef.current) beep();
      seen.current = ids;
    } catch (e) { setOrders(o => o ?? []); toast(e instanceof Error ? e.message : "Could not load orders", "err"); }
  }, [call, toast]);

  useEffect(() => {
    void load();
    const t = setInterval(() => { if (!document.hidden) { void load(); setTick(x => x + 1); } }, 5000);
    return () => clearInterval(t);
  }, [load]);

  async function move(o: Order, status: "preparing" | "ready" | "completed" | "cancelled") {
    if (status === "cancelled" && !confirm(`Void order #${shortId(o.id)}?`)) return;
    setBusy(o.id);
    try { await call(`/orders/${o.id}`, { method: "PATCH", body: JSON.stringify({ status }) }); await load(); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not update the order", "err"); }
    finally { setBusy(""); }
  }

  const columns: { key: string; title: string; icon: "bell" | "flame" | "check"; list: Order[] }[] = [
    { key: "active", title: "New", icon: "bell", list: (orders ?? []).filter(o => o.status === "active") },
    { key: "preparing", title: "Preparing", icon: "flame", list: (orders ?? []).filter(o => o.status === "preparing") },
    { key: "ready", title: "Ready for pickup", icon: "check", list: (orders ?? []).filter(o => o.status === "ready") },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Kitchen" title={<>Order <span className="text-grad">board</span></>} right={
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={sound} className="btn-ghost" onClick={() => { setSound(s => !s); if (!sound) beep(); }}><Icon name={sound ? "volume" : "mute"} className="h-4 w-4" /> New order sound {sound ? "on" : "off"}</button>
          <a href="/status" target="_blank" rel="noreferrer" className="btn-ghost"><Icon name="monitor" className="h-4 w-4" /> Customer screen</a>
        </div>}>Tickets appear the moment the counter rings them up. Move them along as you go.</PageHeader>

      {!orders && <div className="mt-8 grid gap-4 md:grid-cols-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-64" />)}</div>}
      {orders && (
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {columns.map(col => (
            <section key={col.key} aria-label={col.title} className="rounded-3xl bg-coffee-100/60 p-4">
              <h2 className="flex items-center gap-2 px-1 font-sans text-sm font-extrabold uppercase tracking-wider text-coffee-800"><Icon name={col.icon} className="h-4 w-4" />{col.title}<span className="chip ml-auto bg-coffee-900 text-white">{col.list.length}</span></h2>
              <div className="mt-3 space-y-3">
                {!col.list.length && <Empty icon="check" title="Nothing here" />}
                <AnimatePresence initial={false}>
                  {col.list.map(o => {
                    const age = minutesAgo(o.createdAt);
                    return (
                      <motion.article key={o.id} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className={`card !rounded-2xl p-4 ${age >= 10 && col.key !== "ready" ? "ring-2 ring-red-400" : ""}`}>
                        <div className="flex items-center justify-between gap-2"><p className="font-mono text-2xl font-black tracking-wider">#{shortId(o.id)}</p><span className={`chip ${age >= 10 && col.key !== "ready" ? "bg-red-100 text-red-700" : "bg-coffee-100 text-coffee-700"}`}><Icon name="clock" className="mr-1 h-3 w-3" />{age} min</span></div>
                        <ul className="mt-3 space-y-1 text-sm font-semibold">{o.items.map((l, i) => <li key={i}><span className="mr-1.5 inline-grid h-6 min-w-6 place-items-center rounded-md bg-coffee-900 px-1 text-xs text-white">{l.quantity}</span>{l.name}</li>)}</ul>
                        {o.label && <p className="mt-2 text-sm font-bold">{o.label}</p>}
                        {o.note && <p className="mt-2 flex items-start gap-2 rounded-xl bg-amber-100 px-3 py-2 text-sm font-semibold"><Icon name="note" className="mt-0.5 h-4 w-4" />{o.note}</p>}
                        {(o.cashierName || o.baristaName) && <p className="mt-2 text-xs text-coffee-600">{o.cashierName ? `Cashier ${o.cashierName}` : ""}{o.cashierName && o.baristaName ? " · " : ""}{o.baristaName ? `Barista ${o.baristaName}` : ""}</p>}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className={`chip ${o.paymentStatus === "paid" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{o.paymentStatus === "paid" ? "Paid" : "Unpaid"}</span>
                          <span className="chip bg-coffee-100 text-coffee-700">{o.source === "reservation" ? "Reservation" : "Walk-in"}</span>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          {col.key === "active" && <button type="button" disabled={busy === o.id} className="btn-primary btn-sm col-span-2 !py-3" onClick={() => void move(o, "preparing")}>{busy === o.id ? <Spinner className="h-4 w-4" /> : "Start preparing"}</button>}
                          {col.key === "preparing" && <button type="button" disabled={busy === o.id} className="btn-ember btn-sm col-span-2 !py-3" onClick={() => void move(o, "ready")}>{busy === o.id ? <Spinner className="h-4 w-4" /> : "Mark ready"}</button>}
                          {col.key === "ready" && <button type="button" disabled={busy === o.id || o.paymentStatus !== "paid"} title={o.paymentStatus !== "paid" ? "Take payment at the POS first" : undefined} className="btn-primary btn-sm col-span-2 !py-3" onClick={() => void move(o, "completed")}>{busy === o.id ? <Spinner className="h-4 w-4" /> : o.paymentStatus === "paid" ? "Handed over" : "Waiting for payment"}</button>}
                          {o.paymentStatus !== "paid" && <button type="button" disabled={busy === o.id} className="btn-ghost btn-sm col-span-2 !text-red-600" onClick={() => void move(o, "cancelled")}>Void order</button>}
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
