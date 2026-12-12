// components/date-picker.tsx
"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "./icon";
import { niceDate } from "@/lib/format";

const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

type Props = {
  value: string; onChange: (iso: string) => void; min: string; max: string;
  /** Return a short reason (or true) to grey a date out, for example a day off. */
  isDisabled?: (iso: string) => boolean | string;
  label?: string; placeholder?: string; invalid?: boolean; describedBy?: string;
};

/**
 * A month calendar in a popover (a bottom sheet on phones). Dates outside min/max, and dates `isDisabled`
 * returns something for, cannot be chosen. All dates are plain YYYY-MM-DD strings, so there is no time-zone drift.
 */
export default function DatePicker({ value, onChange, min, max, isDisabled, label = "Date", placeholder = "Choose a date", invalid, describedBy }: Props) {
  const [open, setOpen] = useState(false);
  const start = value || min;
  const [view, setView] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey); document.addEventListener("mousedown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [open]);

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
    const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
    return [...Array<null>(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  }, [view]);

  const minKey = min.slice(0, 7), maxKey = max.slice(0, 7);
  const viewKey = `${view.y}-${pad(view.m + 1)}`;
  const shift = (d: number) => setView(v => { const t = new Date(Date.UTC(v.y, v.m + d, 1)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() }; });

  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-describedby={describedBy} onClick={() => setOpen(o => !o)}
        data-invalid={invalid || undefined} className={`input flex !h-14 items-center justify-between gap-3 text-left ${value ? "!text-coffee-900" : "!text-coffee-400"} ${open ? "!border-ember-500 !bg-white" : ""}`}>
        <span className="flex items-center gap-3"><Icon name="calendar" className="h-5 w-5 text-ember-600" /><span className="font-bold">{value ? niceDate(value) : placeholder}</span></span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} aria-hidden className="text-coffee-400">▾</motion.span>
      </button>
      <AnimatePresence>
        {open && (
          <>
            <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[55] bg-coffee-950/40 sm:hidden" onClick={() => setOpen(false)} />
            <motion.div role="dialog" aria-label={label} id={id} initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: 0.98 }} transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="fixed inset-x-0 bottom-0 z-[56] rounded-t-[2rem] border border-coffee-100 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-lift sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-2 sm:w-[22rem] sm:rounded-3xl sm:pb-5">
              <div className="mb-3 flex items-center justify-between">
                <button type="button" aria-label="Previous month" disabled={viewKey <= minKey} onClick={() => shift(-1)} className="grid h-11 w-11 place-items-center rounded-full border border-coffee-200 text-lg transition active:scale-90 disabled:opacity-30">‹</button>
                <AnimatePresence mode="wait" initial={false}><motion.p key={viewKey} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="font-display text-lg font-bold">{MONTHS[view.m]} {view.y}</motion.p></AnimatePresence>
                <button type="button" aria-label="Next month" disabled={viewKey >= maxKey} onClick={() => shift(1)} className="grid h-11 w-11 place-items-center rounded-full border border-coffee-200 text-lg transition active:scale-90 disabled:opacity-30">›</button>
              </div>
              <div className="grid grid-cols-7 text-center text-[11px] font-bold uppercase tracking-wider text-coffee-500">{WEEK.map(w => <span key={w} className="py-1">{w}</span>)}</div>
              <div className="grid grid-cols-7 gap-y-1" role="grid">
                {cells.map((d, i) => {
                  if (d === null) return <span key={`b${i}`} />;
                  const key = iso(view.y, view.m, d);
                  const out = key < min || key > max;
                  const block = !out && isDisabled?.(key);
                  const off = out || Boolean(block);
                  const on = key === value;
                  return (
                    <button key={key} type="button" role="gridcell" aria-selected={on} aria-label={`${niceDate(key)}${typeof block === "string" ? `, ${block}` : block ? ", closed" : ""}`} disabled={off} title={typeof block === "string" ? block : undefined}
                      onClick={() => { onChange(key); setOpen(false); }}
                      className={`relative mx-auto grid h-11 w-11 place-items-center rounded-full text-sm font-bold tabular-nums transition active:scale-90 ${on ? "text-white" : off ? "cursor-not-allowed text-coffee-300" : key === min ? "text-ember-600 hover:bg-coffee-50" : "hover:bg-coffee-50"} ${block ? "line-through decoration-coffee-300" : ""}`}>
                      {on && <motion.span layoutId={`dp-${id}`} className="absolute inset-0 rounded-full bg-coffee-900 shadow-soft" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                      <span className="relative">{d}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 flex items-center gap-2 text-xs text-coffee-600"><span className="inline-block h-2 w-2 rounded-full bg-coffee-300" />Crossed-out dates are days we're closed.</p>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
