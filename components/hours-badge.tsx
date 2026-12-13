// components/hours-badge.tsx
"use client";

import { useEffect, useState } from "react";
import { hoursFor, openNow, dayOffFor } from "@/lib/hours";
import { todayManila } from "@/lib/time";
import { niceTime } from "@/lib/format";
import { useSettings } from "./use-settings";
import { useT } from "./lang";

/** "Open now · until 8:00 PM", "Closed today (Holiday)" or "Opens 7:00 AM". Recomputed every minute. */
export default function HoursBadge({ className = "" }: { className?: string }) {
  const { settings: s, loaded } = useSettings();
  const { t } = useT();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 60_000); return () => clearInterval(t); }, []);
  if (!loaded) return <span className={`${className} opacity-0`}>Loading hours</span>;
  const today = todayManila();
  const off = dayOffFor(s, today), h = hoursFor(s, today), open = openNow(s);
  const text = off ? (off.reason ? t("hours.closedWhy", { r: off.reason }) : t("hours.closedToday")) : !h ? t("hours.closedToday") : open ? t("hours.openNow", { t: niceTime(h.to) }) : t("hours.opensAt", { t: niceTime(h.from) });
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="relative flex h-2 w-2"><span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${open ? "animate-ping bg-green-400" : ""}`} /><span className={`relative inline-flex h-2 w-2 rounded-full ${open ? "bg-green-400" : "bg-red-400"}`} /></span>
      {text}
    </span>
  );
}
