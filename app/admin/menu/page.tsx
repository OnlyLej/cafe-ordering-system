// app/admin/menu/page.tsx
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Empty, Gate, PageHeader, Spinner } from "@/components/ui";
import { useAuth, useToast } from "@/components/providers";
import { peso } from "@/lib/format";
import type { MenuCategory, MenuItem } from "@/lib/types";
import { Icon } from "@/components/icon";

type Draft = { id?: string; name: string; categoryId: string; price: string; description: string; imageUrl: string; tags: string; allergens: string; prepTime: string; stock: string; featured: boolean; available: boolean; visible: boolean };
const blank = (categoryId = ""): Draft => ({ name: "", categoryId, price: "", description: "", imageUrl: "", tags: "", allergens: "", prepTime: "5", stock: "", featured: false, available: true, visible: true });
/** Shrinks a photo in the browser before upload, so menu images stay small and fast. */
async function shrink(file: File, max = 900): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const webp = canvas.toDataURL("image/webp", 0.82);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.82);
}
const list = (s: string) => s.split(/[,|;]/).map(x => x.trim()).filter(Boolean);

/** Minimal CSV parser (quoted fields supported) for menu-import-template.csv. */
function parseCsv(text: string) {
  const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.some(x => x.trim()));
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

export default function AdminMenu() { return <Gate need="staff"><Manager /></Gate>; }

function Manager() {
  const { call, isAdmin } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<MenuItem[]>();
  const [cats, setCats] = useState<MenuCategory[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [newCat, setNewCat] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const photo = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try { const [i, c] = await Promise.all([call<MenuItem[]>("/admin/menu/items"), call<MenuCategory[]>("/admin/menu/categories")]); setItems(i.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))); setCats(c); }
    catch (e) { setItems([]); toast(e instanceof Error ? e.message : "Could not load the menu", "err"); }
  }, [call, toast]);
  useEffect(() => { void load(); }, [load]);

  const catName = useMemo(() => Object.fromEntries(cats.map(c => [c.id, c.name])), [cats]);
  const shown = (items ?? []).filter(i => (filter === "all" || i.categoryId === filter) && i.name.toLowerCase().includes(q.toLowerCase()));

  async function save() {
    if (!draft) return;
    const price = Number(draft.price);
    if (!draft.name.trim()) return toast("Give the item a name", "err");
    if (!draft.categoryId) return toast("Choose a category (add one first if there are none)", "err");
    if (!Number.isFinite(price) || price < 0 || draft.price === "") return toast("Enter a valid price", "err");
    setSaving(true);
    const body = { name: draft.name.trim(), categoryId: draft.categoryId, price, description: draft.description.trim(), imageUrl: draft.imageUrl.trim() || null, stock: draft.stock.trim() === "" ? null : Math.max(0, Math.floor(Number(draft.stock) || 0)), tags: list(draft.tags), allergens: list(draft.allergens), prepTime: Math.max(0, Math.round(Number(draft.prepTime) || 0)), featured: draft.featured, available: draft.available, visible: draft.visible };
    try {
      if (draft.id) await call(`/admin/menu/items/${draft.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await call("/admin/menu/items", { method: "POST", body: JSON.stringify(body) });
      toast(draft.id ? "Item updated" : "Item added"); setDraft(null); await load();
    } catch (e) { toast(e instanceof Error ? e.message : "Could not save", "err"); }
    finally { setSaving(false); }
  }
  async function patch(item: MenuItem, p: Partial<MenuItem>) {
    setItems(list => list?.map(i => i.id === item.id ? { ...i, ...p } : i));
    try { await call(`/admin/menu/items/${item.id}`, { method: "PATCH", body: JSON.stringify(p) }); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not update", "err"); await load(); }
  }
  async function del(item: MenuItem) {
    if (!confirm(`Delete "${item.name}" permanently?`)) return;
    try { await call(`/admin/menu/items/${item.id}`, { method: "DELETE" }); toast("Item deleted", "info"); await load(); } catch (e) { toast(e instanceof Error ? e.message : "Could not delete", "err"); }
  }
  async function uploadPhoto(f: File) {
    if (!draft) return;
    if (!f.type.startsWith("image/")) return toast("Choose an image file", "err");
    setUploading(true);
    try {
      const dataUrl = await shrink(f);
      const { url } = await call<{ url: string }>("/admin/menu/images", { method: "POST", body: JSON.stringify({ dataUrl }) });
      setDraft(d => d && { ...d, imageUrl: url });
      toast("Photo uploaded. Save the item to keep it.");
    } catch (e) { toast(e instanceof Error ? e.message : "Could not upload the photo", "err"); }
    finally { setUploading(false); if (photo.current) photo.current.value = ""; }
  }
  async function renameCat() {
    if (!renaming) return;
    const name = renaming.name.trim();
    if (!name) { setRenaming(null); return; }
    try { await call(`/admin/menu/categories/${renaming.id}`, { method: "PATCH", body: JSON.stringify({ name }) }); setRenaming(null); await load(); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not rename", "err"); }
  }
  function duplicate(item: MenuItem) {
    setDraft({ name: `${item.name} (copy)`, categoryId: item.categoryId, price: String(item.price), description: item.description, imageUrl: item.imageUrl ?? "", tags: item.tags.join(", "), allergens: item.allergens.join(", "), prepTime: String(item.prepTime), stock: item.stock === undefined ? "" : String(item.stock), featured: item.featured, available: item.available, visible: item.visible });
  }
  async function addCat() {
    const name = newCat.trim(); if (!name) return;
    try { await call("/admin/menu/categories", { method: "POST", body: JSON.stringify({ name, order: cats.length, visible: true }) }); setNewCat(""); toast("Category added"); await load(); } catch (e) { toast(e instanceof Error ? e.message : "Could not add", "err"); }
  }
  async function delCat(c: MenuCategory) {
    if (!confirm(`Delete category "${c.name}"?`)) return;
    try { await call(`/admin/menu/categories/${c.id}`, { method: "DELETE" }); if (filter === c.id) setFilter("all"); await load(); } catch (e) { toast(e instanceof Error ? e.message : "Could not delete", "err"); }
  }
  async function publish() {
    setPublishing(true);
    try { await call("/admin/menu/publish", { method: "POST" }); toast("Menu published. The live site is up to date."); } catch (e) { toast(e instanceof Error ? e.message : "Could not publish", "err"); }
    finally { setPublishing(false); }
  }
  async function importCsv(f: File) {
    try {
      const rows = parseCsv(await f.text()); if (!rows.length) return toast("That CSV has no rows", "err");
      const byName = new Map(cats.map(c => [c.name.toLowerCase(), c.id])); const byId = new Set(cats.map(c => c.id));
      let ok = 0, bad = 0;
      for (const r of rows) {
        let categoryId = byId.has(r.categoryId) ? r.categoryId : byName.get((r.categoryId ?? "").toLowerCase());
        try {
          if (!categoryId && r.categoryId) { const c = await call<{ id: string }>("/admin/menu/categories", { method: "POST", body: JSON.stringify({ name: r.categoryId, order: byName.size }) }); categoryId = c.id; byName.set(r.categoryId.toLowerCase(), c.id); }
          await call("/admin/menu/items", { method: "POST", body: JSON.stringify({ categoryId, name: r.name, description: r.description ?? "", price: Number(r.price), imageUrl: r.imageUrl || undefined, tags: list(r.tags ?? ""), allergens: list(r.allergens ?? ""), prepTime: Number(r.prepTime) || 5, available: r.available !== "false", visible: r.visible !== "false", featured: r.featured === "true", order: Number(r.order) || 0 }) });
          ok++;
        } catch { bad++; }
      }
      toast(`Imported ${ok} item${ok === 1 ? "" : "s"}${bad ? `, ${bad} skipped` : ""}`, bad ? "info" : "ok"); await load();
    } catch { toast("Could not read that file", "err"); }
    if (file.current) file.current.value = "";
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-5 sm:py-10 lg:py-14">
      <PageHeader eyebrow="Menu manager" title={<>Catalog & <span className="text-grad">publish</span></>} right={isAdmin && (
        <div className="flex flex-wrap gap-2"><input ref={file} type="file" accept=".csv,text/csv" hidden onChange={e => e.target.files?.[0] && void importCsv(e.target.files[0])} /><button type="button" className="btn-ghost" onClick={() => file.current?.click()}><Icon name="upload" className="h-4 w-4" /> Import CSV</button><button type="button" className="btn-primary" onClick={() => void publish()} disabled={publishing}>{publishing ? <Spinner className="h-4 w-4" /> : "Publish menu"}</button><button type="button" className="btn-ember" onClick={() => setDraft(blank(cats[0]?.id))}><Icon name="plus" className="h-4 w-4" /> New item</button></div>
      )}>{isAdmin ? "Edit anything here. Changes show on the live menu right away." : "Staff can mark items sold out or back in stock. The owner edits everything else."}</PageHeader>

      {isAdmin && (
        <section className="card mt-8 p-5">
          <p className="text-sm font-bold">Categories</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <AnimatePresence>{cats.map(c => <motion.span key={c.id} layout initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.7, opacity: 0 }} className="flex items-center gap-1.5 rounded-full bg-coffee-100 py-1.5 pl-3.5 pr-2 text-sm font-bold">{renaming?.id === c.id
              ? <form className="flex items-center gap-1" onSubmit={e => { e.preventDefault(); void renameCat(); }}><input autoFocus aria-label="Category name" className="h-7 w-32 rounded-lg border border-coffee-200 bg-white px-2 text-sm" value={renaming.name} onChange={e => setRenaming({ id: c.id, name: e.target.value })} onKeyDown={e => e.key === "Escape" && setRenaming(null)} /><button type="submit" aria-label="Save name" className="grid h-7 w-7 place-items-center rounded-full bg-coffee-900 text-white"><Icon name="check" className="h-3.5 w-3.5" /></button></form>
              : <>{c.name}<button type="button" aria-label={`Rename ${c.name}`} onClick={() => setRenaming({ id: c.id, name: c.name })} className="grid h-7 w-7 place-items-center rounded-full hover:bg-coffee-200"><Icon name="edit" className="h-3.5 w-3.5" /></button></>}
              <button type="button" aria-label={`Delete ${c.name}`} onClick={() => void delCat(c)} className="grid h-7 w-7 place-items-center rounded-full bg-coffee-200 hover:bg-red-200"><Icon name="x" className="h-3.5 w-3.5" /></button></motion.span>)}</AnimatePresence>
            <form className="flex gap-2" onSubmit={e => { e.preventDefault(); void addCat(); }}><input className="input !h-10 !w-44 !rounded-full" placeholder="New category" aria-label="New category name" value={newCat} onChange={e => setNewCat(e.target.value)} /><button className="btn-primary btn-sm" type="submit">Add</button></form>
          </div>
        </section>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="no-scrollbar flex flex-1 gap-2 overflow-x-auto">{[{ id: "all", name: "All" }, ...cats].map(c => <button key={c.id} type="button" onClick={() => setFilter(c.id)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${filter === c.id ? "bg-coffee-900 text-white" : "bg-coffee-100 text-coffee-700 hover:bg-coffee-200"}`}>{c.name}</button>)}</div>
        <input className="input !rounded-full sm:!w-60" placeholder="Search items" aria-label="Search items" value={q} onChange={e => setQ(e.target.value)} />
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {!items && [0, 1, 2, 3].map(i => <div key={i} className="skeleton h-36" />)}
        <AnimatePresence mode="popLayout">
          {shown.map(item => (
            <motion.article key={item.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className={`card p-5 ${item.visible ? "" : "opacity-60"}`}>
              <div className="flex items-start gap-4">
                {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-2xl object-cover" /> : <div aria-hidden className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-coffee-100 text-coffee-500"><Icon name="coffee" className="h-7 w-7" /></div>}
                <div className="min-w-0 flex-1"><div className="flex justify-between gap-3"><h2 className="truncate font-sans text-base font-bold">{item.name}{item.featured && <Icon name="star" className="ml-2 inline h-4 w-4 text-ember-500" />}</h2><span className="font-display text-lg font-bold tabular-nums">{peso(item.price)}</span></div><p className="text-xs font-bold uppercase tracking-wider text-ember-600">{catName[item.categoryId] ?? "No category"}</p><p className="mt-1 line-clamp-2 text-sm text-coffee-600">{item.description || "No description yet."}</p></div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" aria-pressed={!item.available} onClick={() => void patch(item, { available: !item.available })} className={`chip min-h-8 gap-1.5 transition active:scale-95 ${item.available ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"}`}><span aria-hidden className="h-2 w-2 rounded-full bg-current" />{item.available ? "In stock" : "Sold out"}</button>{item.stock !== undefined && <span className="chip bg-coffee-100 text-coffee-800">{item.stock} left</span>}
                {isAdmin && <button type="button" onClick={() => void patch(item, { visible: !item.visible })} className={`chip transition active:scale-95 ${item.visible ? "bg-coffee-100 text-coffee-800" : "bg-coffee-50 text-coffee-500"}`}>{item.visible ? "Live on site" : "Hidden"}</button>}
                {isAdmin && <span className="ml-auto flex gap-2"><button type="button" className="btn-ghost btn-sm" onClick={() => setDraft({ id: item.id, name: item.name, categoryId: item.categoryId, price: String(item.price), description: item.description, imageUrl: item.imageUrl ?? "", tags: item.tags.join(", "), allergens: item.allergens.join(", "), prepTime: String(item.prepTime), stock: item.stock === undefined ? "" : String(item.stock), featured: item.featured, available: item.available, visible: item.visible })}>Edit</button><button type="button" className="btn-ghost btn-sm" onClick={() => duplicate(item)}>Duplicate</button><button type="button" className="btn-ghost btn-sm !text-red-600" onClick={() => void del(item)}>Delete</button></span>}
              </div>
            </motion.article>
          ))}
        </AnimatePresence>
        {items && !shown.length && <div className="md:col-span-2"><Empty title="No items here" action={isAdmin ? <button className="btn-ember btn-sm" onClick={() => setDraft(blank(cats[0]?.id))}>Add an item</button> : undefined}>Add one, or import a CSV. A template is included in the project as menu-import-template.csv.</Empty></div>}
      </div>

      <AnimatePresence>
        {draft && (
          <motion.div className="fixed inset-0 z-[66] grid place-items-end bg-coffee-950/60 backdrop-blur-sm sm:place-items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDraft(null)} onKeyDown={e => e.key === "Escape" && setDraft(null)}>
            <motion.form role="dialog" aria-modal="true" aria-label={draft.id ? "Edit item" : "New item"} onClick={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); void save(); }} initial={{ y: 80, opacity: 0, scale: 0.97 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 28 }} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[2rem] bg-white p-6 shadow-lift sm:rounded-[2rem]">
              <div className="flex items-center justify-between"><h2 className="font-display text-2xl font-bold">{draft.id ? "Edit item" : "New item"}</h2><button type="button" aria-label="Close" onClick={() => setDraft(null)} className="grid h-10 w-10 place-items-center rounded-full bg-coffee-100"><Icon name="x" className="h-4 w-4" /></button></div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-bold sm:col-span-2">Name<input className="input mt-1.5" autoFocus value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
                <label className="text-sm font-bold">Category<select className="input mt-1.5" value={draft.categoryId} onChange={e => setDraft({ ...draft, categoryId: e.target.value })}><option value="" disabled>Choose…</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                <label className="text-sm font-bold">Price (₱)<input className="input mt-1.5 tabular-nums" type="number" min="0" step="0.01" inputMode="decimal" value={draft.price} onChange={e => setDraft({ ...draft, price: e.target.value })} /></label>
                <label className="text-sm font-bold sm:col-span-2">Description<textarea className="input mt-1.5 !h-auto min-h-[76px] py-3" maxLength={1000} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
                <div className="sm:col-span-2">
                  <p className="text-sm font-bold">Photo <span className="font-normal text-coffee-500">(optional)</span></p>
                  <div className="mt-1.5 flex items-center gap-3">
                    {draft.imageUrl ? <img src={draft.imageUrl} alt="Item preview" className="h-20 w-20 shrink-0 rounded-2xl object-cover" /> : <div aria-hidden className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-coffee-100 text-coffee-500"><Icon name="image" className="h-8 w-8" /></div>}
                    <div className="flex flex-wrap gap-2">
                      <input ref={photo} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => e.target.files?.[0] && void uploadPhoto(e.target.files[0])} />
                      <button type="button" className="btn-ghost btn-sm" disabled={uploading} onClick={() => photo.current?.click()}>{uploading ? <Spinner className="h-4 w-4" /> : <Icon name="upload" className="h-4 w-4" />} Upload photo</button>
                      {draft.imageUrl && <button type="button" className="btn-ghost btn-sm !text-red-600" onClick={() => setDraft({ ...draft, imageUrl: "" })}><Icon name="trash" className="h-4 w-4" /> Remove</button>}
                    </div>
                  </div>
                  <label className="mt-3 block text-xs font-semibold text-coffee-600">Or paste an image link<input className="input mt-1" type="url" placeholder="https://…" value={draft.imageUrl.startsWith("/api/") ? "" : draft.imageUrl} onChange={e => setDraft({ ...draft, imageUrl: e.target.value })} /></label>
                </div>
                <label className="text-sm font-bold">Tags<input className="input mt-1.5" placeholder="bestseller, vegan" value={draft.tags} onChange={e => setDraft({ ...draft, tags: e.target.value })} /></label>
                <label className="text-sm font-bold">Allergens<input className="input mt-1.5" placeholder="milk, gluten" value={draft.allergens} onChange={e => setDraft({ ...draft, allergens: e.target.value })} /></label>
                <label className="text-sm font-bold">Prep time (min)<input className="input mt-1.5" type="number" min="0" value={draft.prepTime} onChange={e => setDraft({ ...draft, prepTime: e.target.value })} /></label>
                <label className="text-sm font-bold">Stock left <span className="font-normal text-coffee-500">(blank = not counted)</span><input className="input mt-1.5 tabular-nums" type="number" min="0" inputMode="numeric" placeholder="e.g. 24" value={draft.stock} onChange={e => setDraft({ ...draft, stock: e.target.value })} /></label>
                <div className="flex flex-wrap items-end gap-4 text-sm font-semibold">{([["featured", "Popular"], ["available", "In stock"], ["visible", "Show on site"]] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-orange-500" checked={draft[k]} onChange={e => setDraft({ ...draft, [k]: e.target.checked })} />{l}</label>)}</div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3"><button type="button" className="btn-ghost" onClick={() => setDraft(null)}>Cancel</button><button type="submit" className="btn-ember" disabled={saving}>{saving ? <Spinner className="h-4 w-4" /> : "Save item"}</button></div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
