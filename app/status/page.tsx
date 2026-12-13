// app/status/page.tsx
"use client";

import { memo, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Equalizer } from "@/components/ui";
import { useSettings } from "@/components/use-settings";
import { useT } from "@/components/lang";

type Ticket = { id: string; status: string; items: number };
type Board = { preparing: Ticket[]; ready: Ticket[] };
type Playing = { enabled: boolean; playing: boolean; title?: string; artist?: string; albumArt?: string };

/**
 * One panel of the customer screen. It lives outside StatusPage on purpose: a component declared inside another
 * is a brand-new component on every render, which replays every animation each time data is polled.
 * Inside the panel there is only text; the panel itself is the only shape.
 */
const Panel = memo(function Panel({ title, list, ready, big, showCount }: { title: string; list: Ticket[]; ready?: boolean; big: boolean; showCount: boolean }) {
  const { t: tr } = useT();
  return (
    <section aria-label={title} className={`flex min-h-[38dvh] min-w-0 flex-col overflow-hidden rounded-[2rem] p-5 sm:p-8 ${ready ? "bg-green-700 text-white" : "bg-coffee-900 text-white"}`}>
      <h2 className={`font-display font-bold ${big ? "text-[clamp(2.25rem,6vw,4.5rem)]" : "text-[clamp(1.5rem,4.5vw,2.75rem)]"}`}>{title}</h2>
      <ul className="mt-5 grid flex-1 content-start gap-x-4 gap-y-3 sm:gap-y-5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${big ? "11rem" : "7.5rem"}, 1fr))` }} aria-live={ready ? "polite" : "off"}>
        <AnimatePresence initial={false} mode="popLayout">
          {list.map(tk => (
            <motion.li key={tk.id} layout="position" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }} transition={{ type: "spring", stiffness: 320, damping: 26 }} className="min-w-0 text-center">
              <span className={`block break-all font-mono font-black leading-none tracking-wider ${big ? "text-[clamp(2.25rem,6vw,4.25rem)]" : "text-[clamp(1.5rem,5vw,3rem)]"}`}>{tk.id}</span>
              {showCount && <span className="mt-1 block text-xs font-semibold text-white/70 sm:text-sm">{tr(tk.items === 1 ? "status.item" : "status.items", { n: tk.items })}</span>}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <AnimatePresence>{!list.length && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`mt-auto pt-4 text-white/70 ${big ? "text-2xl" : "text-base sm:text-lg"}`}>{ready ? tr("status.noneReady") : tr("status.noneKitchen")}</motion.p>}</AnimatePresence>
    </section>
  );
});

/**
 * The customer screen for the counter TV or a phone. Content only: no navigation, title or footer
 * (the site chrome hides itself on this route). Shows order numbers, never names.
 */
export default function StatusPage() {
  const { settings } = useSettings();
  const { t: tt } = useT();
  const cs = settings.customerScreen;
  const big = cs.scale === "large";
  const [board, setBoard] = useState<Board>();
  const [failed, setFailed] = useState(false);
  const [np, setNp] = useState<Playing>();
  const lastBoard = useRef("");
  const lastNp = useRef("");

  useEffect(() => {
    let stop = false;
    const poll = async () => {
      try {
        const b = await fetch("/api/v1/orders/board", { cache: "no-store" }).then(r => r.json());
        if (stop || !b.data) return;
        setFailed(false);
        // Only update when something changed, so a poll with no news causes no re-render at all.
        const key = JSON.stringify(b.data);
        if (key !== lastBoard.current) { lastBoard.current = key; setBoard(b.data); }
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
    const poll = async () => {
      try {
        const b = await fetch("/api/v1/songs/now-playing", { cache: "no-store" }).then(r => r.json());
        if (stop || !b.data) return;
        const d = b.data as Playing;
        const key = `${d.playing}|${d.title}|${d.artist}`;
        if (key !== lastNp.current) { lastNp.current = key; setNp(d); }
      } catch { /* keep the last known song */ }
    };
    void poll();
    const t = setInterval(() => { void poll(); }, 8000);
    return () => { stop = true; clearInterval(t); };
  }, [showMusic]);

  return (
    <main className="flex min-h-[100dvh] flex-col gap-3 bg-cream p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:gap-5 sm:p-6">
      {failed && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{tt("status.retry")}</p>}
      {!board && !failed && <div className="grid flex-1 gap-3 md:grid-cols-2"><div className="skeleton min-h-[38dvh]" /><div className="skeleton min-h-[38dvh]" /></div>}
      {board && <div className="grid flex-1 grid-rows-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-5 md:grid-cols-2 md:grid-rows-1"><Panel title={tt("status.preparing")} list={board.preparing} big={big} showCount={cs.showItemCount} /><Panel title={tt("status.ready")} list={board.ready} ready big={big} showCount={cs.showItemCount} /></div>}
      <AnimatePresence>
        {showMusic && np?.playing && np.title && (
          <motion.p key="np" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} className="flex min-w-0 items-center justify-center gap-3 px-2 text-center text-sm font-semibold text-coffee-700 sm:text-base">
            <Equalizer className="h-4 shrink-0 text-ember-600" />
            <span className="min-w-0 truncate">{np.title}{np.artist ? ` · ${np.artist}` : ""}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </main>
  );
}
