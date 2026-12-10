"use client";

import { useEffect, useMemo, useState } from "react";
import type { MenuCategory, MenuItem } from "@/lib/types";

type Category = { id: string; name: string; visible: boolean };

function currency(value: number) {
  return `₱${value.toFixed(2)}`;
}

export default function MenuClient() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [active, setActive] = useState<string>("all");

  useEffect(() => {
    fetch("/api/v1/menu").then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Menu is unavailable");
      setCategories(result.data?.categories ?? []);
      setItems(result.data?.items ?? []);
    }).catch(error => setError(error instanceof Error ? error.message : "Menu is unavailable")).finally(() => setLoading(false));
  }, []);

  const visibleItems = useMemo(() => items.filter(item => item.visible), [items]);
  const shown = active === "all" ? visibleItems : visibleItems.filter(item => item.categoryId === active);

  if (loading) {
    return (
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-52 animate-pulse rounded-3xl bg-coffee-100/60" />
        ))}
      </div>
    );
  }

  if (error) {
    return <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800">{error}</div>;
  }

  if (!items.length) {
    return <div className="mt-8 rounded-2xl border border-coffee-100 bg-white p-8 text-center text-coffee-700">The menu is empty. Staff can add items from the admin panel.</div>;
  }

  return (
    <div>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        <button type="button" aria-pressed={active === "all"} onClick={() => setActive("all")} className={`press hit h-11 rounded-full px-4 text-sm font-semibold ${active === "all" ? "bg-coffee-900 text-white" : "border border-coffee-100 bg-white text-coffee-700"}`}>All</button>
        {categories.map(category => (
          <button key={category.id} type="button" aria-pressed={active === category.id} onClick={() => setActive(category.id)} className={`press hit h-11 rounded-full px-4 text-sm font-semibold ${active === category.id ? "bg-coffee-900 text-white" : "border border-coffee-100 bg-white text-coffee-700"}`}>{category.name}</button>
        ))}
      </div>

      <div className="stagger mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map(item => (
          <article key={item.id} className="group flex flex-col overflow-hidden rounded-3xl border border-coffee-100 bg-white shadow-sm zoom-in-frame">
            {item.imageUrl ? (
              <div className="aspect-[4/3] overflow-hidden">
                <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
              </div>
            ) : (
              <div className="grid aspect-[4/3] place-items-center bg-gradient-to-br from-coffee-100 to-orange-100">
                <span aria-hidden="true" className="text-6xl">{item.tags.includes("food") ? "🥐" : "☕"}</span>
              </div>
            )}
            {item.featured && <span className="absolute left-4 top-4 rounded-full bg-coffee-900/90 px-3 py-1 text-xs font-bold uppercase tracking-wide text-orange-100">Popular</span>}
            {!item.available && <span className="absolute right-4 top-4 rounded-full bg-red-600 px-3 py-1 text-xs font-bold uppercase text-white">Sold out</span>}

            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-bold text-coffee-900">{item.name}</h2>
                <span className="shrink-0 text-lg font-bold tabular-nums text-coffee-900">{currency(item.price)}</span>
              </div>
              {item.description && <p className="mt-2 text-sm text-coffee-700">{item.description}</p>}
              {item.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {item.tags.map(tag => <span key={tag} className="rounded-full bg-coffee-50 px-2.5 py-1 text-xs font-semibold text-coffee-500">{tag}</span>)}
                </div>
              )}
              {item.allergens.length > 0 && <p className="mt-3 text-xs text-coffee-500">Contains {item.allergens.join(", ")}</p>}
              <div className="mt-auto pt-4">
                <a href="/reserve" className="press inline-flex h-11 items-center rounded-xl border border-coffee-200 px-4 text-sm font-bold text-coffee-900">Pre-order with a table</a>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
