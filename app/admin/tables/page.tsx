// app/admin/tables/page.tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Gate, PageHeader, Spinner } from "@/components/ui";
import { Icon } from "@/components/icon";
import { useAuth, useToast } from "@/components/providers";
import FloorMap, { type TableRow } from "@/components/floor-map";

export default function TablesPage() { return <Gate need="admin" title="Owner access only"><Editor /></Gate>; }

function Editor() {
  const { call } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState<TableRow[]>();
  const [sel, setSel] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const load = useCallback(async () => { try { setRows(await call<TableRow[]>("/admin/tables")); } catch (e) { toast(e instanceof Error ? e.message : "Could not load tables", "err"); } }, [call, toast]);
  useEffect(() => { void load(); }, [load]);

  const edit = (id: string, patch: Partial<TableRow>) => { setRows(r => r?.map(t => (t.id === id ? { ...t, ...patch } : t))); setDirty(true); };
  const add = () => {
    const n = (rows?.length ?? 0) + 1;
    const id = `new-${Date.now()}`;
    setRows(r => [...(r ?? []), { id, name: `T${n}`, seats: 4, x: 20 + ((n * 17) % 60), y: 20 + ((n * 23) % 55), shape: "square", active: true, status: "free" }]);
    setSel(id); setDirty(true);
  };
  const remove = (id: string) => { setRows(r => r?.filter(t => t.id !== id)); setSel(null); setDirty(true); };

  async function save() {
    if (!rows) return; setSaving(true);
    try {
      const body = { tables: rows.map(t => ({ ...(t.id.startsWith("new-") ? {} : { id: t.id }), name: t.name, seats: Number(t.seats) || 1, x: t.x, y: t.y, shape: t.shape, active: t.active })) };
      setRows(await call<TableRow[]>("/admin/tables", { method: "PUT", body: JSON.stringify(body) })); setDirty(false); setSel(null); toast("Floor plan saved");
    } catch (e) { toast(e instanceof Error ? e.message : "Could not save", "err"); }
    finally { setSaving(false); }
  }

  const cur = rows?.find(t => t.id === sel);
  const seats = rows?.filter(t => t.active).reduce((n, t) => n + Number(t.seats), 0) ?? 0;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Owner" title={<>Floor <span className="text-grad">plan</span></>}>Add your tables and drag them where they sit in the cafe. Staff use this plan to seat guests.</PageHeader>
      {!rows ? <div className="skeleton mt-8 h-72" /> : (
        <div className="mt-8 space-y-4">
          <FloorMap tables={rows} selectedId={sel} onSelect={t => setSel(t.id)} onMove={(id, x, y) => edit(id, { x, y })} />
          <p className="text-sm text-coffee-600">{rows.filter(t => t.active).length} tables · {seats} seats. Drag a table to move it; tap it to edit.</p>
          <AnimatePresence>
            {cur && (
              <motion.div key={cur.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} className="card grid gap-3 p-4 sm:grid-cols-4 sm:p-5">
                <label className="block text-sm font-bold">Name<input className="input mt-1.5" maxLength={20} value={cur.name} onChange={e => edit(cur.id, { name: e.target.value })} /></label>
                <label className="block text-sm font-bold">Seats<input className="input mt-1.5 tabular-nums" type="number" inputMode="numeric" min={1} max={30} value={cur.seats} onChange={e => edit(cur.id, { seats: Number(e.target.value) })} /></label>
                <label className="block text-sm font-bold">Shape<select className="input mt-1.5" value={cur.shape} onChange={e => edit(cur.id, { shape: e.target.value as TableRow["shape"] })}><option value="square">Square</option><option value="round">Round</option><option value="wide">Long</option></select></label>
                <div className="flex items-end gap-2">
                  <button type="button" className={`min-h-12 flex-1 rounded-2xl px-3 text-sm font-bold ${cur.active ? "bg-green-100 text-green-800" : "bg-coffee-100 text-coffee-600"}`} onClick={() => edit(cur.id, { active: !cur.active })}>{cur.active ? "In use" : "Switched off"}</button>
                  <button type="button" aria-label="Delete table" className="grid h-12 w-12 place-items-center rounded-2xl border border-red-200 text-red-600" onClick={() => remove(cur.id)}><Icon name="trash" className="h-5 w-5" /></button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="sticky bottom-24 z-30 flex gap-3 md:bottom-4"><button type="button" className="btn-ghost bg-white" onClick={add}><Icon name="plus" className="h-4 w-4" /> Add table</button><button type="button" className="btn-ember flex-1 sm:flex-none" disabled={!dirty || saving} onClick={() => void save()}>{saving ? <Spinner className="h-4 w-4" /> : "Save floor plan"}</button></div>
        </div>
      )}
    </main>
  );
}
