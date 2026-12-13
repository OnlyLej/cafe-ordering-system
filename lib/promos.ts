// lib/promos.ts
import { weekday } from "./hours";

export type Promo = { id: string; name: string; type: "percent" | "amount"; value: number; days: number[]; from?: string; to?: string; startDate?: string; endDate?: string; minSpend?: number; active: boolean };

const mins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };

/** Does the promo run on this date (Manila, YYYY-MM-DD) at this minute of the day, for an order of this size? */
export function promoApplies(p: Promo, date: string, minuteOfDay: number, subtotal = Infinity) {
  if (!p.active) return false;
  if (p.days.length && !p.days.includes(weekday(date))) return false;
  if (p.startDate && date < p.startDate) return false;
  if (p.endDate && date > p.endDate) return false;
  if (p.from && p.to && (minuteOfDay < mins(p.from) || minuteOfDay >= mins(p.to))) return false;
  if (p.minSpend && subtotal < p.minSpend) return false;
  return true;
}

/** The promo that saves the most on this subtotal. Promos never stack. */
export function bestPromo(promos: Promo[], date: string, minuteOfDay: number, subtotal: number): Promo | null {
  let best: Promo | null = null, bestSave = 0;
  for (const p of promos) {
    if (!promoApplies(p, date, minuteOfDay, subtotal)) continue;
    const save = p.type === "percent" ? subtotal * p.value / 100 : Math.min(p.value, subtotal);
    if (save > bestSave) { best = p; bestSave = save; }
  }
  return best;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function describePromo(p: Promo) {
  const off = p.type === "percent" ? `${p.value}% off` : `₱${p.value} off`;
  const when = [p.days.length && p.days.length < 7 ? p.days.map(d => DAYS[d]).join(", ") : "", p.from && p.to ? `${p.from}–${p.to}` : "", p.minSpend ? `min ₱${p.minSpend}` : ""].filter(Boolean).join(" · ");
  return `${off}${when ? ` (${when})` : ""}`;
}
