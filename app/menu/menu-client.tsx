// app/menu/menu-client.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { MenuCategory, MenuItem } from "@/lib/types";
import { peso } from "@/lib/format";
import { Empty, PageHeader, Tilt } from "@/components/ui";
import { Icon, type IconName } from "@/components/icon";

const glyph = (item: MenuItem, cat?: string): IconName => {
  const t = `${item.name} ${cat ?? ""} ${item.tags.join(" ")}`.toLowerCase();
  if (/croissant|pastr|bread|bake/.test(t)) return "croissant"; if (/cake|dessert|sweet/.test(t)) return "cake"; if (/cookie/.test(t)) return "cookie";
  if (/cold|iced|frappe|tea|matcha/.test(t)) return "cup"; if (/sandwich|food|meal/.test(t)) return "sandwich"; return "coffee";
};

export default function MenuClient() {
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [active, setActive] = useState("all");
  const [query, setQuery] = useState("");

  const load = () => {
    setLoading(true); setError("");
    fetch("/api/v1/menu", { cache: "no-store" }).then(async r => {
      const body = await r.json();
      if (!r.ok) throw new Error(body.error?.message ?? "Menu is unavailable");
      setCategories(body.data?.categories ?? []); setItems(body.data?.items ?? []);
    }).catch(e => setError(e instanceof Error ? e.message : "Menu is unavailable")).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const catName = useMemo(() => Object.fromEntries(categories.map(c => [c.id, c.name])), [categories]);
  const shown = useMemo(() => items.filter(i => (active === "all" || i.categoryId === active) && `${i.name} ${i.description} ${i.tags.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase())), [items, active, query]);

  return (
    <div>
      <PageHeader eyebrow="Live menu" title={<>What we're <span className="text-grad">serving</span></>}>Filter by category or search. Sold-out items stay visible so you know what's coming back.</PageHeader>

      <div className="sticky top-[76px] z-30 -mx-5 mt-8 bg-cream/85 px-5 py-3 backdrop-blur-lg">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="no-scrollbar flex flex-1 gap-2 overflow-x-auto" role="group" aria-label="Filter by category">
            {[{ id: "all", name: "All" }, ...categories].map(c => (
              <button key={c.id} type="button" aria-pressed={active === c.id} onClick={() => setActive(c.id)} className="relative shrink-0 rounded-full px-4 py-2.5 text-sm font-bold transition-colors">
                {active === c.id && <motion.span layoutId="cat-pill" className="absolute inset-0 rounded-full bg-coffee-900" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                <span className={`relative ${active === c.id ? "text-white" : "text-coffee-700"}`}>{c.name}</span>
              </button>
            ))}
          </div>
          <label className="relative sm:w-64"><span className="sr-only">Search the menu</span><span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-coffee-400"><Icon name="search" className="h-4 w-4" /></span><input className="input !rounded-full !pl-10" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search the menu" /></label>
        </div>
      </div>

      {loading && <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-72 !rounded-3xl" />)}</div>}
      {error && <div className="mt-8"><Empty icon="alert" title="Menu is unavailable" action={<button className="btn-primary" onClick={load}>Try again</button>}>{error}</Empty></div>}
      {!loading && !error && !items.length && <div className="mt-8"><Empty title="The menu is empty">The owner can add items from the admin panel.</Empty></div>}
      {!loading && !error && items.length > 0 && !shown.length && <div className="mt-8"><Empty icon="search" title="Nothing matches">Try another word or category.</Empty></div>}

      <motion.div layout className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {shown.map((item, i) => (
            <motion.article key={item.id} layout initial={{ opacity: 0, y: 30, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: "spring", stiffness: 300, damping: 28, delay: Math.min(i, 8) * 0.04 }}>
              <Tilt className="h-full rounded-3xl" max={5}>
                <div className={`group relative flex h-full flex-col overflow-hidden rounded-3xl border border-coffee-100 bg-white shadow-soft transition-shadow hover:shadow-lift ${item.available ? "" : "saturate-50"}`}>
                  <div className="relative aspect-[4/3] overflow-hidden">
                    {item.imageUrl
                       
                      ? <img src={item.imageUrl} alt={item.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
                      : <div className="grid h-full w-full place-items-center bg-gradient-to-br from-coffee-100 via-orange-50 to-amber-100"><span aria-hidden className="text-coffee-400 transition-transform duration-500 group-hover:scale-125 group-hover:rotate-6"><Icon name={glyph(item, catName[item.categoryId])} className="h-20 w-20" strokeWidth={1.25} /></span></div>}
                    <div className="absolute left-3 top-3 flex gap-2">
                      {item.featured && <span className="chip animate-pop bg-coffee-900/90 uppercase tracking-wide text-orange-100 backdrop-blur"><Icon name="star" className="mr-1 h-3 w-3" />Popular</span>}
                    </div>
                    {!item.available && <span className="chip absolute right-3 top-3 bg-red-600 uppercase text-white">Sold out</span>}
                    <span className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1.5 font-display text-base font-bold tabular-nums shadow-soft backdrop-blur">{peso(item.price)}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-ember-600">{catName[item.categoryId] ?? "Menu"} · {item.prepTime} min</p>
                    <h2 className="mt-1 font-display text-xl font-bold">{item.name}</h2>
                    {item.description && <p className="mt-2 text-sm leading-6 text-coffee-700">{item.description}</p>}
                    {item.tags.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{item.tags.map(t => <span key={t} className="chip bg-coffee-50 text-coffee-600">{t}</span>)}</div>}
                    {item.allergens.length > 0 && <p className="mt-3 flex items-center gap-1.5 text-xs text-coffee-600"><Icon name="alert" className="h-3.5 w-3.5 shrink-0" />Contains {item.allergens.join(", ")}</p>}
                    <div className="mt-auto pt-5">{item.available ? <Link href="/reserve" className="btn-ghost btn-sm w-full">Pre-order with a table →</Link> : <span className="block text-center text-xs font-semibold text-coffee-500">Back soon</span>}</div>
                  </div>
                </div>
              </Tilt>
            </motion.article>
          ))}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
