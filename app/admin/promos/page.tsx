// app/admin/promos/page.tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Gate, PageHeader, Spinner } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import { Switch } from "@/components/switch";
import DatePicker from "@/components/date-picker";
import { describePromo, type Promo } from "@/lib/promos";
import { todayManila } from "@/lib/time";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const blank = (): Promo => ({ id: `new-${Date.now()}`, name: "", type: "percent", value: 10, days: [], active: true });

export default function PromosPage() { return <Gate need="admin" title="Owner access only"><Editor /></Gate>; }

function Editor() {
  const { call } = useAuth();
  const toast = useToast();
  const [list, setList] = useState<Promo[]>();
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const today = todayManila();
  const far = `${Number(today.slice(0, 4)) + 3}-12-31`;

  const load = useCallback(async () => { try { setList(await call<Promo[]>("/admin/promos")); } catch (e) { toast(e instanceof Error ? e.message : "Could not load promos", "err"); } }, [call, toast]);
  useEffect(() => { void load(); }, [load]);
  const edit = (id: string, patch: Partial<Promo>) => { setList(l => l?.map(p => (p.id === id ? { ...p, ...patch } : p))); setDirty(true); };

  async function save() {
    if (!list) return; setSaving(true);
    try {
      const promos = list.map(p => ({ ...(p.id.startsWith("new-") ? {} : { id: p.id }), name: p.name.trim(), type: p.type, value: Number(p.value), days: p.days, ...(p.from && p.to ? { from: p.from, to: p.to } : {}), ...(p.startDate ? { startDate: p.startDate } : {}), ...(p.endDate ? { endDate: p.endDate } : {}), ...(p.minSpend ? { minSpend: Number(p.minSpend) } : {}), active: p.active }));
      setList(await call<Promo[]>("/admin/promos", { method: "PUT", body: JSON.stringify({ promos }) })); setDirty(false); toast("Promos saved");
    } catch (e) { toast(e instanceof Error ? e.message : "Could not save", "err"); }
    finally { setSaving(false); }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Owner" title={<>Promos & <span className="text-grad">happy hours</span></>}>Set discounts for certain days, times or dates. The best one applies automatically at the counter. Promos never stack, and a manual discount replaces them.</PageHeader>
      {!list ? <div className="skeleton mt-8 h-48" /> : (
        <div className="mt-8 space-y-4">
          <AnimatePresence initial={false}>
            {list.map(p => (
              <motion.section key={p.id} layout="position" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} className={`card p-4 sm:p-5 ${p.active ? "" : "opacity-70"}`}>
                <div className="flex items-start gap-3"><label className="min-w-0 flex-1 text-sm font-bold">Name<input className="input mt-1.5" maxLength={40} placeholder="e.g. Monday 20% off" value={p.name} onChange={e => edit(p.id, { name: e.target.value })} /></label>
                  <button type="button" aria-label="Delete promo" className="mt-7 grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-red-200 text-red-600" onClick={() => { setList(l => l?.filter(x => x.id !== p.id)); setDirty(true); }}><Icon name="trash" className="h-5 w-5" /></button></div>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <div className="flex rounded-2xl bg-coffee-100 p-1">{(["percent", "amount"] as const).map(t => <button key={t} type="button" aria-pressed={p.type === t} onClick={() => edit(p.id, { type: t })} className={`min-h-10 rounded-xl px-4 text-sm font-bold ${p.type === t ? "bg-white shadow-soft" : "text-coffee-600"}`}>{t === "percent" ? "% off" : "₱ off"}</button>)}</div>
                  <input aria-label="Amount" className="input !h-12 !w-28 tabular-nums" type="number" inputMode="decimal" min="0" value={p.value} onChange={e => edit(p.id, { value: Number(e.target.value) })} />
                  <label className="text-sm font-bold">Min. spend<input className="input mt-1.5 !h-12 !w-28 tabular-nums" type="number" inputMode="decimal" min="0" placeholder="₱0" value={p.minSpend ?? ""} onChange={e => edit(p.id, { minSpend: e.target.value ? Number(e.target.value) : undefined })} /></label>
                </div>
                <p className="mt-4 text-sm font-bold">Days <span className="font-normal text-coffee-500">(none selected = every day)</span></p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">{DAYS.map((d, i) => { const on = p.days.includes(i); return <button key={d} type="button" aria-pressed={on} onClick={() => edit(p.id, { days: on ? p.days.filter(x => x !== i) : [...p.days, i].sort() })} className={`min-h-10 min-w-12 rounded-full border px-3 text-sm font-bold ${on ? "border-coffee-900 bg-coffee-900 text-white" : "border-coffee-200"}`}>{d}</button>; })}</div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="text-sm font-bold">From (time)<input type="time" className="input mt-1.5 tabular-nums" value={p.from ?? ""} onChange={e => edit(p.id, { from: e.target.value || undefined })} /></label>
                  <label className="text-sm font-bold">Until (time)<input type="time" className="input mt-1.5 tabular-nums" value={p.to ?? ""} onChange={e => edit(p.id, { to: e.target.value || undefined })} /></label>
                  <div><p className="mb-1.5 text-sm font-bold">Starts on <span className="font-normal text-coffee-500">(optional)</span></p><DatePicker value={p.startDate ?? ""} onChange={v => edit(p.id, { startDate: v })} min={today} max={far} label="Start date" placeholder="Any date" /></div>
                  <div><p className="mb-1.5 text-sm font-bold">Ends on <span className="font-normal text-coffee-500">(optional)</span></p><DatePicker value={p.endDate ?? ""} onChange={v => edit(p.id, { endDate: v })} min={p.startDate || today} max={far} label="End date" placeholder="No end" /></div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><Switch checked={p.active} onChange={v => edit(p.id, { active: v })} label="Active" /><p className="text-xs text-coffee-600">{p.name ? describePromo(p) : "Give it a name"}</p></div>
              </motion.section>
            ))}
          </AnimatePresence>
          {!list.length && <p className="rounded-2xl bg-coffee-50 px-4 py-6 text-center text-sm text-coffee-600">No promos yet. Add one, like "Weekday happy hour: 15% off, 2 to 4 PM".</p>}
          <div className="sticky bottom-24 z-30 flex gap-3 md:bottom-4"><button type="button" className="btn-ghost bg-white" onClick={() => { setList(l => [...(l ?? []), blank()]); setDirty(true); }}><Icon name="plus" className="h-4 w-4" /> Add promo</button><button type="button" className="btn-ember flex-1 sm:flex-none" disabled={!dirty || saving} onClick={() => void save()}>{saving ? <Spinner className="h-4 w-4" /> : "Save promos"}</button></div>
        </div>
      )}
    </main>
  );
}
