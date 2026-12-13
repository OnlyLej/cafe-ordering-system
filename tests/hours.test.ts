import { describe, expect, it } from "vitest";
import { DEFAULT_GENERAL, normalizeGeneral } from "@/lib/general";
import { dayOffFor, hoursFor, slotsFor, summarizeHours, weekday } from "@/lib/hours";
import { compactedOrder } from "@/lib/compact";
import { isIdle } from "@/lib/idle";

const g = normalizeGeneral({
  hours: [{ open: false }, { open: true, from: "08:00", to: "18:00" }, ...Array(5).fill({ open: true, from: "07:00", to: "20:00" })],
  daysOff: [{ date: "2026-12-24", endDate: "2026-12-26", reason: "Christmas" }],
});

describe("opening hours", () => {
  it("finds the weekday of a date", () => { expect(weekday("2026-12-14")).toBe(1); });
  it("closes on a weekly closure", () => { expect(hoursFor(g, "2026-12-13")).toBeNull(); });
  it("closes on days off, including ranges", () => { expect(dayOffFor(g, "2026-12-25")?.reason).toBe("Christmas"); expect(hoursFor(g, "2026-12-26")).toBeNull(); });
  it("builds slots up to the last seating", () => {
    const slots = slotsFor(g, "2026-12-14");
    expect(slots[0]).toBe("08:00"); expect(slots[slots.length - 1]).toBe("17:30");
  });
  it("summarizes the week", () => { expect(summarizeHours(g.hours)).toBe("Mon 8 AM – 6 PM · Tue–Sat 7 AM – 8 PM · Sun closed"); });
  it("falls back to defaults on junk", () => { expect(normalizeGeneral({ hours: "x", pos: 5 }).pos).toEqual(DEFAULT_GENERAL.pos); });
});

describe("cleanup helpers", () => {
  it("keeps only name, price and quantity per line", () => { expect(compactedOrder({ items: [{ name: "Latte", price: 120, quantity: 2, options: ["x"] }] })).toEqual({ items: [{ name: "Latte", price: 120, quantity: 2 }], compacted: true }); });
});

describe("speaker idle detection", () => {
  const item = { id: "t", name: "n", duration_ms: 200_000, artists: [], album: {} };
  it("nothing loaded is idle", () => { expect(isIdle(null)).toBe(true); });
  it("playing is not idle", () => { expect(isIdle({ isPlaying: true, progressMs: 5000, item })).toBe(false); });
  it("parked at the start or end of a song is idle", () => { expect(isIdle({ isPlaying: false, progressMs: 0, item })).toBe(true); expect(isIdle({ isPlaying: false, progressMs: 199_000, item })).toBe(true); });
  it("paused mid-song is not idle", () => { expect(isIdle({ isPlaying: false, progressMs: 90_000, item })).toBe(false); });
});

describe("week math used by the schedule", () => {
  it("weeks start on Monday", () => {
    const add = (d: string, n: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
    const mondayOf = (d: string) => add(d, -((weekday(d) + 6) % 7));
    expect(mondayOf("2026-12-13")).toBe("2026-12-07");
    expect(mondayOf("2026-12-14")).toBe("2026-12-14");
  });
});
