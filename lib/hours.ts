// lib/hours.ts
import type { DayHours, DayOff, General } from "./general";
import { manilaNow, toMinutes } from "./time";

type HoursSource = Pick<General, "hours" | "daysOff" | "slotIntervalMinutes" | "lastSeatingMinutes">;

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** Day of the week (0 = Sunday) of a YYYY-MM-DD date. The date itself carries no time zone, so UTC is safe here. */
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

export function dayOffFor(g: Pick<General, "daysOff">, date: string): DayOff | undefined {
  return g.daysOff.find(d => date >= d.date && date <= (d.endDate ?? d.date));
}

/** Opening hours that apply on a date, or null when the cafe is closed (weekly closure or a day off). */
export function hoursFor(g: Pick<General, "hours" | "daysOff">, date: string): DayHours | null {
  if (dayOffFor(g, date)) return null;
  const h = g.hours[weekday(date)];
  return h?.open ? h : null;
}

export const fmtMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Every time a table can be booked on a date, in HH:MM. Empty when the cafe is closed. */
export function slotsFor(g: HoursSource, date: string): string[] {
  const h = hoursFor(g, date);
  if (!h) return [];
  const start = toMinutes(h.from), end = toMinutes(h.to) - g.lastSeatingMinutes;
  const out: string[] = [];
  for (let m = start; m <= end; m += g.slotIntervalMinutes) out.push(fmtMin(m));
  return out;
}

/** Is the cafe open right now (Manila time)? Used for the "Open now" badge. */
export function openNow(g: Pick<General, "hours" | "daysOff">, at = Date.now()) {
  const d = manilaNow(at);
  const date = d.toISOString().slice(0, 10);
  const h = hoursFor(g, date);
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes();
  return Boolean(h && mins >= toMinutes(h.from) && mins < toMinutes(h.to));
}

const t12 = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h >= 12 ? "PM" : "AM"}`; };

/** "Mon–Fri 7 AM – 8 PM · Sat 8 AM – 6 PM · Sun closed": consecutive days with identical hours are grouped. */
export function summarizeHours(hours: DayHours[]): string {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const label = (d: DayHours) => (d.open ? `${t12(d.from)} – ${t12(d.to)}` : "closed");
  const groups: { days: number[]; text: string }[] = [];
  for (const i of order) {
    const text = label(hours[i]);
    const last = groups[groups.length - 1];
    if (last && last.text === text) last.days.push(i); else groups.push({ days: [i], text });
  }
  return groups.map(g => `${g.days.length > 1 ? `${DAY_NAMES[g.days[0]].slice(0, 3)}–${DAY_NAMES[g.days[g.days.length - 1]].slice(0, 3)}` : DAY_NAMES[g.days[0]].slice(0, 3)} ${g.text}`).join(" · ");
}
