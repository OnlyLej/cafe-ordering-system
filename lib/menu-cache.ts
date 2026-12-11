// lib/menu-cache.ts
import { revalidateTag } from "next/cache";

/** Call after any change that customers should see on the menu (items, categories, stock, sold-out). */
export const refreshMenu = () => revalidateTag("menu");
