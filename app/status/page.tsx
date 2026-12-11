// app/status/page.tsx
"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "@/components/icon";

type Ticket = { id: string; status: string; items: number };
type Board = { preparing: Ticket[]; ready: Ticket[] };

/** Public screen for the counter TV or a customer's phone. Shows only order numbers, never names. */
export default function StatusPage() {
  const [board, setBoard] = useState<Board>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stop = false;
    const poll = async () => {
      try {
        const b = await fetch("/api/v1/orders/board", { cache: "no-store" }).then(r => r.json());
        if (!stop && b.data) { setBoard(b.data); setFailed(false); }
      } catch { if (!stop) setFailed(true); }
    };
    void poll();
    const t = setInterval(() => { if (!document.hidden) void poll(); }, 5000);
    return () => { stop = true; clearInterval(t); };
  }, []);

  const Column = ({ title, icon, list, ready }: { title: string; icon: "flame" | "check"; list: Ticket[]; ready?: boolean }) => (
    <section aria-label={title} className={`rounded-[2rem] p-6 sm:p-8 ${ready ? "bg-green-600 text-white" : "bg-coffee-900 text-white"}`}>
      <h2 className="flex items-center gap-3 font-display text-3xl font-bold sm:text-4xl"><Icon name={icon} className="h-8 w-8" />{title}</h2>
      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-live={ready ? "polite" : "off"}>
        <AnimatePresence>
          {list.map(t => <motion.li key={t.id} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="rounded-2xl bg-white/15 py-4 text-center font-mono text-3xl font-black tracking-wider sm:text-4xl">{t.id}</motion.li>)}
        </AnimatePresence>
      </ul>
      {board && !list.length && <p className="mt-6 text-lg text-white/70">{ready ? "Nothing ready yet." : "No orders in the kitchen."}</p>}
    </section>
  );

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 lg:py-14">
      <p className="eyebrow">Order status</p>
      <h1 className="h-page mt-2">Your order, <span className="text-grad">live</span></h1>
      <p className="mt-3 max-w-xl text-coffee-700">Find your call number. When it moves to Ready, come pick it up at the counter.</p>
      {failed && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">Can't reach the kitchen right now. Retrying.</p>}
      {!board && !failed && <div className="mt-8 grid gap-5 md:grid-cols-2"><div className="skeleton h-64" /><div className="skeleton h-64" /></div>}
      {board && (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <Column title="Preparing" icon="flame" list={board.preparing} />
          <Column title="Ready" icon="check" list={board.ready} ready />
        </div>
      )}
    </main>
  );
}
