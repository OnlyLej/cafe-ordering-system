// components/music-keeper.tsx
"use client";

import { useEffect } from "react";
import { useAuth } from "./providers";
import { useSettings } from "./use-settings";

/**
 * Invisible. While a staff member is signed in on any screen (the kitchen tablet, the POS, the admin page), it nudges
 * the server every 30 seconds so the cafe speaker restarts by itself when a song ends or the room goes quiet.
 * Customers never run this, and it does nothing when songs are switched off.
 */
export default function MusicKeeper() {
  const { isStaff, call } = useAuth();
  const { settings } = useSettings();
  const on = isStaff && settings.features.songs;
  useEffect(() => {
    if (!on) return;
    const ping = () => { void call("/admin/songs/keepalive", { method: "POST" }).catch(() => {}); };
    ping();
    const t = setInterval(ping, 30_000);
    return () => clearInterval(t);
  }, [on, call]);
  return null;
}
