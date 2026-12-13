// components/floor-map.tsx
"use client";

import { useRef } from "react";
import { motion } from "framer-motion";

export type TableRow = { id: string; name: string; seats: number; x: number; y: number; shape: "round" | "square" | "wide"; active: boolean; status?: "free" | "occupied"; partyName?: string; partySize?: number; seatedAt?: number };

const SIZE: Record<TableRow["shape"], string> = { round: "h-[4.25rem] w-[4.25rem] rounded-full", square: "h-[4.25rem] w-[4.25rem] rounded-2xl", wide: "h-[4.25rem] w-[7rem] rounded-2xl" };

/**
 * A plan of the cafe floor. Tables sit at percentage positions, so the plan scales to any screen.
 * With `onMove` the tables can be dragged (mouse or finger); otherwise they can only be tapped.
 */
export default function FloorMap({ tables, selectedId, onSelect, onMove, highlight }: { tables: TableRow[]; selectedId?: string | null; onSelect?: (t: TableRow) => void; onMove?: (id: string, x: number, y: number) => void; highlight?: (t: TableRow) => boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);

  const place = (e: React.PointerEvent, id: string) => {
    const r = box.current?.getBoundingClientRect(); if (!r || !onMove) return;
    const x = Math.min(96, Math.max(4, ((e.clientX - r.left) / r.width) * 100));
    const y = Math.min(94, Math.max(6, ((e.clientY - r.top) / r.height) * 100));
    onMove(id, Math.round(x * 10) / 10, Math.round(y * 10) / 10);
  };

  return (
    <div ref={box} className="relative aspect-[4/3] w-full touch-pan-y overflow-hidden rounded-3xl border border-coffee-100 bg-[radial-gradient(circle,#e7d9cc_1px,transparent_1px)] bg-[length:22px_22px] bg-coffee-50/70" role="group" aria-label="Floor plan">
      {tables.map(t => {
        const occupied = t.status === "occupied";
        const sel = selectedId === t.id;
        const match = highlight?.(t);
        return (
          <motion.button key={t.id} type="button" layout={false} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: t.active ? 1 : 0.45, scale: sel ? 1.08 : 1 }} transition={{ type: "spring", stiffness: 360, damping: 26 }}
            style={{ left: `${t.x}%`, top: `${t.y}%`, touchAction: onMove ? "none" : "manipulation" }}
            onPointerDown={e => { if (!onMove) return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { id: t.id, moved: false }; }}
            onPointerMove={e => { if (drag.current?.id === t.id) { drag.current.moved = true; place(e, t.id); } }}
            onPointerUp={() => { const d = drag.current; drag.current = null; if (!d?.moved) onSelect?.(t); }}
            onClick={() => { if (!onMove) onSelect?.(t); }}
            aria-label={`${t.name}, ${t.seats} seats, ${occupied ? `taken${t.partyName ? ` by ${t.partyName}` : ""}` : "free"}`} aria-pressed={sel}
            className={`absolute grid -translate-x-1/2 -translate-y-1/2 select-none place-items-center border-2 text-center shadow-soft transition-colors ${SIZE[t.shape]} ${sel ? "z-10 border-coffee-900" : "border-white"} ${occupied ? "bg-ember-500 text-white" : match ? "bg-green-300 text-green-950 ring-4 ring-green-400/50" : "bg-green-100 text-green-900"} ${onMove ? "cursor-grab active:cursor-grabbing" : ""}`}>
            <span className="pointer-events-none max-w-full truncate px-1 text-xs font-extrabold leading-tight">{t.name}</span>
            <span className="pointer-events-none text-[10px] font-semibold leading-none opacity-80">{occupied && t.partyName ? t.partyName.split(" ")[0] : `${t.seats} seats`}</span>
          </motion.button>
        );
      })}
      {!tables.length && <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-coffee-500">No tables yet.</p>}
    </div>
  );
}
