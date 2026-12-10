"use client";

import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";

type MenuItem = { id: string; name: string; description: string; price: number; available: boolean; visible: boolean };

async function token() { return auth.currentUser?.getIdToken(); }

export default function AdminMenu() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState({ name: "", price: "" });

  const load = async () => {
    const bearer = await token();
    const response = await fetch("/api/v1/admin/menu/items", { headers: bearer ? { Authorization: `Bearer ${bearer}` } : {} });
    const body = await response.json();
    setItems(((body.data ?? []) as MenuItem[]).sort((a, b) => a.name.localeCompare(b.name)));
  };

  useEffect(() => { void load(); }, []);

  const publish = async () => {
    const bearer = await token();
    const response = await fetch("/api/v1/admin/menu/publish", { method: "POST", headers: bearer ? { Authorization: `Bearer ${bearer}` } : {} });
    setMessage(response.ok ? "Menu published. The live site now shows these items." : "Admin sign-in required");
  };

  const add = async () => {
    if (!draft.name.trim()) return;
    const bearer = await token();
    const response = await fetch("/api/v1/admin/menu/items", { method: "POST", headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) }, body: JSON.stringify({ categoryId: "coffee", name: draft.name.trim(), price: Number(draft.price) || 0, description: "" }) });
    const body = await response.json();
    setMessage(response.ok ? `Added ${body.data.name}.` : body.error?.message ?? "Could not add item");
    setDraft({ name: "", price: "" });
    if (response.ok) void load();
  };

  const toggle = async (item: MenuItem, key: "available" | "visible") => {
    const bearer = await token();
    const response = await fetch(`/api/v1/admin/menu/items/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) }, body: JSON.stringify({ [key]: !item[key] }) });
    setMessage(response.ok ? "" : "Could not update the item");
    if (response.ok) void load();
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 lg:py-14">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-coffee-500">Menu manager</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight">Catalog and publish</h1>
        </div>
        <button type="button" onClick={() => void publish()} className="h-12 rounded-2xl bg-coffee-900 px-6 text-sm font-bold text-white transition hover:bg-coffee-700">Publish menu</button>
      </div>

      {message && <p className="mt-6 rounded-xl bg-orange-100 px-4 py-3 text-sm font-semibold">{message}</p>}

      <form className="mt-8 grid gap-3 rounded-3xl border border-coffee-100 bg-white p-5 shadow-sm sm:grid-cols-[2fr_1fr_auto]" onSubmit={event => { event.preventDefault(); void add(); }}>
        <label className="text-sm font-semibold text-coffee-900">New item
          <input value={draft.name} onChange={event => setDraft(current => ({ ...current, name: event.target.value }))} placeholder="e.g. Hot chocolate" className="mt-1 h-12 w-full rounded-xl border border-coffee-100 bg-coffee-50 px-3 text-sm font-normal" />
        </label>
        <label className="text-sm font-semibold text-coffee-900">Price (₱)
          <input value={draft.price} onChange={event => setDraft(current => ({ ...current, price: event.target.value }))} type="number" min="0" step="0.01" placeholder="150" className="mt-1 h-12 w-full rounded-xl border border-coffee-100 bg-coffee-50 px-3 text-sm font-normal tabular-nums" />
        </label>
        <button type="submit" className="h-12 self-end rounded-xl bg-coffee-500 px-5 text-sm font-bold text-white transition hover:bg-coffee-700">Add item</button>
      </form>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {items.map(item => (
          <article key={item.id} className="rounded-3xl border border-coffee-100 bg-white p-5 shadow-sm transition hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-bold text-coffee-900">{item.name}</h2>
                <p className="mt-1 text-sm text-coffee-700">{item.description || "No description yet."}</p>
              </div>
              <span className="shrink-0 text-lg font-bold tabular-nums">₱{Number(item.price).toFixed(2)}</span>
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => void toggle(item, "available")} className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${item.available ? "bg-green-100 text-green-800 hover:bg-green-200" : "bg-red-100 text-red-700 hover:bg-red-200"}`}>{item.available ? "Available" : "Sold out"}</button>
              <button type="button" onClick={() => void toggle(item, "visible")} className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${item.visible ? "bg-coffee-100 text-coffee-900 hover:bg-coffee-200" : "bg-coffee-50 text-coffee-500 hover:bg-coffee-100"}`}>{item.visible ? "Live on site" : "Hidden"}</button>
            </div>
          </article>
        ))}
        {items.length === 0 && <p className="rounded-2xl border border-dashed border-coffee-100 bg-white p-6 text-sm text-coffee-700 md:col-span-2">No items yet. Add one above, or run the seed script.</p>}
      </div>
    </main>
  );
}