import { adminDb } from "@/lib/firebase-admin";
import { z } from "zod";

const itemSchema = z.object({ id: z.string(), categoryId: z.string(), name: z.string(), description: z.string(), price: z.number(), imageUrl: z.string().optional(), tags: z.array(z.string()), allergens: z.array(z.string()), prepTime: z.number(), available: z.boolean(), visible: z.boolean(), featured: z.boolean(), order: z.number(), optionGroupIds: z.array(z.string()), stock: z.number().optional() });

/** Returns the published menu for the public site. */
export async function GET() {
  try {
    const [catsSnap, itemsSnap] = await Promise.all([
      adminDb.collection("menuCategories").where("visible", "==", true).get(),
      adminDb.collection("menuItems").where("visible", "==", true).get(),
    ]);
    const categories = catsSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => Number((a as { order?: number }).order ?? 0) - Number((b as { order?: number }).order ?? 0));
    const items = itemsSnap.docs.map(d => itemSchema.parse({ id: d.id, ...d.data() })).sort((a, b) => a.order - b.order);
    return Response.json({ data: { categories, items } });
  } catch (error) {
    console.error("Failed to load menu", error);
    return Response.json({ error: { code: "MENU_UNAVAILABLE", message: "Menu is temporarily unavailable" } }, { status: 503 });
  }
}