// components/use-settings.ts
"use client";

import { useEffect, useState } from "react";
import { DEFAULT_GENERAL, publicGeneral, type PublicGeneral } from "@/lib/general";

/** Public settings (name, hours, days off, feature toggles) shared by every component, fetched once per page load. */
let shared: Promise<PublicGeneral> | null = null;
let at = 0;
const fallback = publicGeneral(DEFAULT_GENERAL);

export function loadSettings(force = false): Promise<PublicGeneral> {
  if (!shared || force || Date.now() - at > 60_000) {
    at = Date.now();
    shared = fetch("/api/v1/settings/public").then(async r => { const b = await r.json(); if (!r.ok || !b.data) throw new Error(); return b.data as PublicGeneral; }).catch(() => { shared = null; return fallback; });
  }
  return shared;
}

/** `loaded` is false until the real settings arrive, so pages can avoid flashing the defaults. */
export function useSettings() {
  const [settings, setSettings] = useState<PublicGeneral>(fallback);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { let live = true; void loadSettings().then(s => { if (live) { setSettings(s); setLoaded(true); } }); return () => { live = false; }; }, []);
  return { settings, loaded };
}
