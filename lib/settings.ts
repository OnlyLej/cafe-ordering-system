// lib/settings.ts
import { revalidateTag, unstable_cache } from "next/cache";
import { adminDb } from "./firebase-admin";
import { normalizeGeneral, type General } from "./general";

/** Cafe settings, cached for 30 seconds and cleared the moment the owner saves a change. */
export const getGeneral = unstable_cache(async (): Promise<General> => {
  const snap = await adminDb.collection("settings").doc("general").get();
  return normalizeGeneral(snap.data());
}, ["general-settings"], { revalidate: 30, tags: ["settings"] });

export const refreshSettings = () => revalidateTag("settings");
