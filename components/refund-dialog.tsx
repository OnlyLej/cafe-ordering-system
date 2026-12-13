// components/refund-dialog.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth, useToast } from "./providers";
import { Spinner } from "./ui";
import { Icon } from "./icon";
import { peso } from "@/lib/format";
import { priceOrder } from "@/lib/pricing";
import { useSettings } from "./use-settings";
import type { MenuItem, Order } from "@/lib/types";

const REASONS = ["Wrong order", "Customer changed mind", "Item unavailable", "Quality issue", "Staff mistake"];

/**
 * Refund or edit a PAID order. Lower quantities (or remove lines) to refund the difference, add items to charge more.
 * The server recomputes everything; this dialog only previews the result.
 */
export default function RefundDialog({ order, onClose, onDone }: { order: Order | null; onClose: () => void; onDone: () => void }) {
  const { call } = useAuth();
  const toast = useToast();
  const { settings } = useSettings();
  const [qty, setQty] = useState<number[]>([]);
  const [adds, setAdds] = useState<{ item: MenuItem; q: number }[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [reason, setReason] = useState("");
  const [tendered, setTendered] = useState("");
  const [restock, setRestock] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (order) { setQty(order.items.map(l => l.quantity)); setAdds([]); setReason(""); setTendered(""); setRestock(true); } }, [order]);
  useEffect(() => { if (order && !menu.length) void fetch("/api/v1/menu", { cache: "no-store" }).then(r => r.json()).then(b => setMenu(((b.data?.items ?? []) as MenuItem[]).filter(i => i.available && i.visible))).catch(() => {}); }, [order, menu.length]);
  useEffect(() => { if (!order) return; const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [order, onClose]);

  const preview = useMemo(() => {
    if (!order) return null;
    const lines = [...order.items.map((l, i) => ({ price: l.price, quantity: qty[i] ?? l.quantity })), ...adds.map(a => ({ price: a.item.price, quantity: a.q }))].filter(l => l.quantity > 0);
    const totals = lines.length ? priceOrder(lines, { taxPercent: settings.pos.taxPercent, discount: order.discount ?? null, maxDiscountPercent: settings.pos.maxDiscountPercent }) : { subtotal: 0, discount: 0, tax: 0, total: 0 };
    return { totals, delta: Math.round((totals.total - order.totals.total) * 100) / 100, full: lines.length === 0 };
  }, [order, qty, adds, settings.pos]);

  async function submit() {
    if (!order || !preview) return;
    setBusy(true);
    try {
      const lines = order.items.map((l, index) => ({ index, quantity: qty[index] ?? l.quantity })).filter((c, i) => c.quantity !== order.items[i].quantity);
      const r = await call<{ delta: number; refund: number; change: number; full: boolean }>(`/orders/${order.id}/revise`, { method: "POST", body: JSON.stringify({ lines, add: adds.map(a => ({ itemId: a.item.id, quantity: a.q })), reason, tendered: preview.delta > 0 ? Number(tendered) : undefined, restock }) });
      toast(r.refund > 0 ? `Give back ${peso(r.refund)} cash` : r.delta > 0 ? `Order updated. Change ${peso(r.change)}` : "Order updated");
      onDone();
    } catch (e) { toast(e instanceof Error ? e.message : "Could not change the order", "err"); }
    finally { setBusy(false); }
  }

  const changed = !!order && !!preview && (preview.delta !== 0 || preview.full);
  const needCash = !!preview && preview.delta > 0;
  const ok = changed && reason.trim().length >= 3 && (!needCash || Number(tendered) >= preview!.delta);

  return (
    <AnimatePresence>
      {order && preview && (
        <motion.div className="fixed inset-0 z-[68] grid place-items-center overflow-y-auto bg-coffee-950/60 p-3 backdrop-blur-sm sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-label="Refund or edit order" onClick={e => e.stopPropagation()} initial={{ y: 40, opacity: 0, scale: 0.97 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ type: "spring", stiffness: 340, damping: 30 }} className="my-auto w-full max-w-lg rounded-[2rem] bg-white p-5 shadow-lift sm:p-7">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-display text-2xl font-bold">Refund or edit</h2><p className="truncate text-sm text-coffee-600">Order <b className="font-mono">#{order.id.slice(0, 6).toUpperCase()}</b>{order.label ? ` · ${order.label}` : ""} · paid {peso(order.totals.total)}</p></div><button type="button" aria-label="Close" onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-coffee-200"><Icon name="x" className="h-4 w-4" /></button></div>

            <ul className="mt-4 divide-y divide-coffee-100">
              {order.items.map((l, i) => (
                <li key={i} className="flex items-center gap-3 py-2.5">
                  <span className={`min-w-0 flex-1 truncate text-sm ${qty[i] === 0 ? "text-coffee-400 line-through" : "font-semibold"}`}>{l.name}<span className="block text-xs font-normal text-coffee-500">{peso(l.price)} each</span></span>
                  <div className="flex shrink-0 items-center gap-2"><button type="button" aria-label={`Fewer ${l.name}`} disabled={(qty[i] ?? 0) <= 0} onClick={() => setQty(q => q.map((v, j) => (j === i ? v - 1 : v)))} className="grid h-10 w-10 place-items-center rounded-full border border-coffee-200 text-lg active:scale-90 disabled:opacity-30">−</button><span className="w-7 text-center font-bold tabular-nums">{qty[i] ?? l.quantity}</span><button type="button" aria-label={`Restore ${l.name}`} disabled={(qty[i] ?? 0) >= l.quantity} onClick={() => setQty(q => q.map((v, j) => (j === i ? v + 1 : v)))} className="grid h-10 w-10 place-items-center rounded-full border border-coffee-200 text-lg active:scale-90 disabled:opacity-30">+</button></div>
                </li>
              ))}
              {adds.map((a, i) => <li key={`a${i}`} className="flex items-center gap-3 py-2.5"><span className="min-w-0 flex-1 truncate text-sm font-semibold text-green-800">+ {a.item.name}</span><span className="tabular-nums text-sm font-bold">×{a.q}</span><button type="button" aria-label={`Remove ${a.item.name}`} onClick={() => setAdds(x => x.filter((_, j) => j !== i))} className="grid h-10 w-10 place-items-center rounded-full border border-coffee-200"><Icon name="x" className="h-4 w-4" /></button></li>)}
            </ul>

            <label className="mt-3 block text-sm font-bold">Add an item<select className="input mt-1.5" value="" onChange={e => { const it = menu.find(m => m.id === e.target.value); if (it) setAdds(a => (a.some(x => x.item.id === it.id) ? a.map(x => (x.item.id === it.id ? { ...x, q: x.q + 1 } : x)) : [...a, { item: it, q: 1 }])); }}><option value="">Choose from the menu…</option>{menu.map(m => <option key={m.id} value={m.id}>{m.name} · {peso(m.price)}</option>)}</select></label>

            <div className="mt-4"><p className="text-sm font-bold">Reason <span className="font-normal text-coffee-500">(required)</span></p><div className="mt-1.5 flex flex-wrap gap-2">{REASONS.map(r => <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(r)} className={`min-h-10 rounded-full border px-3 text-xs font-bold ${reason === r ? "border-coffee-900 bg-coffee-900 text-white" : "border-coffee-200"}`}>{r}</button>)}</div><input className="input mt-2" maxLength={120} placeholder="Or type a reason" value={reason} onChange={e => setReason(e.target.value)} aria-label="Reason" /></div>

            <label className="mt-3 flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-ember-500" checked={restock} onChange={e => setRestock(e.target.checked)} />Put removed items back in stock</label>

            <div className={`mt-4 rounded-2xl p-4 ${preview.delta < 0 ? "bg-amber-50" : preview.delta > 0 ? "bg-green-50" : "bg-coffee-50"}`}>
              <div className="flex items-baseline justify-between gap-3"><span className="text-sm font-bold">{preview.full ? "Full refund" : preview.delta < 0 ? "Give back to customer" : preview.delta > 0 ? "Customer pays extra" : "No change in price"}</span><span className="font-display text-3xl font-extrabold tabular-nums">{peso(Math.abs(preview.delta))}</span></div>
              <p className="mt-1 text-xs text-coffee-600">New order total {peso(preview.totals.total)}. {preview.full ? "The order will be cancelled." : ""}</p>
              {needCash && <label className="mt-3 block text-sm font-bold">Cash received<input className="input mt-1.5 tabular-nums" type="number" inputMode="decimal" min={0} value={tendered} onChange={e => setTendered(e.target.value)} />{Number(tendered) >= preview.delta && <span className="mt-1 block text-xs font-normal">Change {peso(Number(tendered) - preview.delta)}</span>}</label>}
            </div>
            <p className="mt-3 text-xs text-coffee-600">Loyalty points, stock and your cash drawer are adjusted automatically. This is saved in the order history with your name.</p>
            <div className="mt-4 flex gap-2"><button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancel</button><button type="button" className="btn-ember flex-[2]" disabled={!ok || busy} onClick={() => void submit()}>{busy ? <Spinner className="h-5 w-5" /> : preview.full ? "Refund order" : "Save changes"}</button></div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
