// app/api/v1/menu/route.ts
import { unstable_cache } from "next/cache";
import { adminDb } from "@/lib/firebase-admin";
import { error, plain } from "@/lib/api";

/** One malformed document must never take the whole menu down, so every field is defaulted. */
const loadMenu = unstable_cache(async () => {
  const [catsSnap, itemsSnap] = await Promise.all([
    adminDb.collection("menuCategories").get(),
    adminDb.collection("menuItems").get(),
  ]);
  const categories = catsSnap.docs.map(d => plain({ id: d.id, ...d.data() }) as Record<string, unknown>)
    .filter(c => c.visible !== false)
    .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
  const items = itemsSnap.docs.map(d => {
    const x = d.data();
    return {
      id: d.id, categoryId: String(x.categoryId ?? ""), name: String(x.name ?? "Untitled"), description: String(x.description ?? ""),
      price: Number(x.price ?? 0), imageUrl: x.imageUrl ? String(x.imageUrl) : undefined,
      tags: Array.isArray(x.tags) ? x.tags.map(String) : [], allergens: Array.isArray(x.allergens) ? x.allergens.map(String) : [],
      prepTime: Number(x.prepTime ?? 5), available: x.available !== false && x.stock !== 0, visible: x.visible !== false,
      featured: Boolean(x.featured), order: Number(x.order ?? 0), optionGroupIds: Array.isArray(x.optionGroupIds) ? x.optionGroupIds : [],
      stock: typeof x.stock === "number" ? x.stock : undefined,
    };
  }).filter(i => i.visible).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  return { categories, items };
}, ["public-menu"], { revalidate: 30, tags: ["menu"] });

/** Public menu. Cached for 30 seconds and cleared the moment staff change an item or its stock. */
export async function GET() {
  try {
    return Response.json({ data: await loadMenu() }, { headers: { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=60" } });
  } catch (e) {
    console.error("Failed to load menu", e);
    return error("MENU_UNAVAILABLE", "Menu is temporarily unavailable", 503);
  }
}
