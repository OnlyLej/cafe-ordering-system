// app/status/page.tsx
"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "@/components/icon";
import { Equalizer } from "@/components/ui";
import { useSettings } from "@/components/use-settings";

type Ticket = { id: string; status: string; items: number };
type Board = { preparing: Ticket[]; ready: Ticket[] };
type Playing = { enabled: boolean; playing: boolean; title?: string; artist?: string; albumArt?: string };

/**
 * The customer screen for the counter TV or a phone. Content only: no navigation, title or footer
 * (the site chrome hides itself on this route). Shows order numbers, never names.
 */
export default function StatusPage() {
  const { settings } = useSettings();
  const cs = settings.customerScreen;
  const big = cs.scale === "large";
  const [board, setBoard] = useState<Board>();
  const [failed, setFailed] = useState(false);
  const [np, setNp] = useState<Playing>();

  useEffect(() => {
    let stop = false;
    const poll = async () => {
      try {
        const b = await fetch("/api/v1/orders/board", { cache: "no-store" }).then(r => r.json());
        if (!stop && b.data) { setBoard(b.data); setFailed(false); }
      } catch { if (!stop) setFailed(true); }
    };
    void poll();
    const t = setInterval(() => { void poll(); }, 4000);
    return () => { stop = true; clearInterval(t); };
  }, []);

  const showMusic = cs.showNowPlaying && settings.features.songs;
  useEffect(() => {
    if (!showMusic) { setNp(undefined); return; }
    let stop = false;
    const poll = async () => { try { const b = await fetch("/api/v1/songs/now-playing", { cache: "no-store" }).then(r => r.json()); if (!stop) setNp(b.data); } catch { /* keep last */ } };
    void poll();
    const t = setInterval(() => { void poll(); }, 8000);
    return () => { stop = true; clearInterval(t); };
  }, [showMusic]);

  const Column = ({ title, icon, list, ready }: { title: string; icon: "flame" | "check"; list: Ticket[]; ready?: boolean }) => (
    <section aria-label={title} className={`flex min-h-[40dvh] flex-col rounded-[2rem] p-5 sm:p-8 ${ready ? "bg-green-600 text-white" : "bg-coffee-900 text-white"}`}>
      <h2 className={`flex items-center gap-3 font-display font-bold ${big ? "text-5xl" : "text-3xl sm:text-4xl"}`}><Icon name={icon} className={big ? "h-10 w-10" : "h-7 w-7 sm:h-8 sm:w-8"} />{title}<span className="ml-auto rounded-full bg-white/15 px-4 py-1 text-xl tabular-nums">{list.length}</span></h2>
      <ul className={`mt-6 grid flex-1 content-start gap-3 ${big ? "grid-cols-2 xl:grid-cols-3" : "grid-cols-2 sm:grid-cols-3"}`} aria-live={ready ? "polite" : "off"}>
        <AnimatePresence>
          {list.map(t => (
            <motion.li key={t.id} layout initial={{ opacity: 0, scale: 0.6, y: 20 }} animate={ready ? { opacity: 1, scale: [1, 1.06, 1], y: 0 } : { opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.6 }} transition={ready ? { scale: { repeat: Infinity, duration: 2.4, ease: "easeInOut" }, default: { type: "spring", stiffness: 300, damping: 24 } } : { type: "spring", stiffness: 300, damping: 24 }}
              className={`rounded-2xl bg-white/15 py-4 text-center font-mono font-black tracking-wider ${big ? "text-6xl" : "text-3xl sm:text-5xl"}`}>
              {t.id}
              {cs.showItemCount && <span className="mt-1 block font-sans text-xs font-semibold tracking-normal text-white/70">{t.items} item{t.items === 1 ? "" : "s"}</span>}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {board && !list.length && <p className={`mt-6 text-white/70 ${big ? "text-3xl" : "text-lg"}`}>{ready ? "Nothing ready yet." : "No orders in the kitchen."}</p>}
    </section>
  );

  return (
    <main className="flex min-h-[100dvh] flex-col gap-4 bg-cream p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:gap-5 sm:p-6">
      {failed && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">Can't reach the kitchen right now. Retrying.</p>}
      {!board && !failed && <div className="grid flex-1 gap-4 md:grid-cols-2"><div className="skeleton min-h-[40dvh]" /><div className="skeleton min-h-[40dvh]" /></div>}
      {board && <div className="grid flex-1 gap-4 sm:gap-5 md:grid-cols-2"><Column title="Preparing" icon="flame" list={board.preparing} /><Column title="Ready" icon="check" list={board.ready} ready /></div>}
      <AnimatePresence>
        {showMusic && np?.playing && np.title && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="flex items-center gap-3 rounded-2xl bg-coffee-950 px-4 py-3 text-white">
            {np.albumArt ? <img src={np.albumArt} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" /> : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-coffee-800"><Icon name="music" className="h-6 w-6" /></span>}
            <div className="min-w-0 flex-1"><p className="truncate font-bold">{np.title}</p><p className="truncate text-sm text-coffee-300">{np.artist}</p></div>
            <Equalizer className="h-6 text-orange-300" />
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
