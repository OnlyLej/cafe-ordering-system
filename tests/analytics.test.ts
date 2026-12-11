// tests/analytics.test.ts
import { describe, expect, it } from "vitest";
import { summarize } from "@/lib/analytics";

const today = new Date("2026-12-11T06:00:00Z"); // 2:00 pm in Manila
const order = (iso: string, total: number, extra: object = {}) => ({ paymentStatus: "paid", status: "completed", totals: { total }, items: [{ name: "Latte", quantity: 2, price: total / 2 }], createdAt: iso, ...extra });

describe("summarize", () => {
  it("counts only paid orders as revenue", () => {
    const r = summarize([order("2026-12-11T03:00:00Z", 200), order("2026-12-11T03:30:00Z", 100, { paymentStatus: "unpaid" }), order("2026-12-11T04:00:00Z", 50, { status: "cancelled" })], 7, today);
    expect(r.totals).toMatchObject({ revenue: 200, orders: 1, average: 200, unpaid: 1, cancelled: 1 });
  });
  it("returns one bucket per day, ending today", () => {
    const r = summarize([], 7, today);
    expect(r.days).toHaveLength(7);
    expect(r.days.at(-1)?.date).toBe("2026-12-11");
  });
  it("buckets by Manila time, not UTC", () => {
    // 17:30 UTC on the 10th is 1:30 am on the 11th in Manila.
    const r = summarize([order("2026-12-10T17:30:00Z", 80)], 3, today);
    expect(r.days.find(d => d.date === "2026-12-11")?.revenue).toBe(80);
    expect(r.hours[1]).toBe(1);
  });
  it("ranks best sellers by quantity", () => {
    const r = summarize([order("2026-12-11T03:00:00Z", 100), order("2026-12-11T04:00:00Z", 60, { items: [{ name: "Mocha", quantity: 1, price: 60 }] })], 3, today);
    expect(r.topItems[0]).toMatchObject({ name: "Latte", quantity: 2 });
  });
  it("ignores orders outside the range", () => {
    expect(summarize([order("2026-11-01T03:00:00Z", 999)], 7, today).totals.revenue).toBe(0);
  });
});
