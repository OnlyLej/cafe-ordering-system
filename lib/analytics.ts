// lib/analytics.ts
export type OrderLike = { paymentStatus?: string; status?: string; totals?: { total?: number }; items?: { name?: string; quantity?: number; price?: number }[]; createdAt?: string | Date };
export type Analytics = {
  days: { date: string; revenue: number; orders: number }[];
  hours: number[];
  topItems: { name: string; quantity: number; revenue: number }[];
  totals: { revenue: number; orders: number; average: number; unpaid: number; cancelled: number };
};

const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" });
const hourOf = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Manila", hour: "2-digit", hour12: false });
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Builds the sales report. Only paid orders count as revenue. Days and hours use cafe time (Manila). */
export function summarize(orders: OrderLike[], days: number, today = new Date()): Analytics {
  const byDay = new Map<string, { revenue: number; orders: number }>();
  for (let i = days - 1; i >= 0; i--) byDay.set(ymd.format(new Date(today.getTime() - i * 86_400_000)), { revenue: 0, orders: 0 });

  const hours = Array<number>(24).fill(0);
  const items = new Map<string, { quantity: number; revenue: number }>();
  let revenue = 0, paidCount = 0, unpaid = 0, cancelled = 0;

  for (const o of orders) {
    if (o.status === "cancelled") { cancelled++; continue; }
    if (o.paymentStatus !== "paid") { unpaid++; continue; }
    const at = o.createdAt ? new Date(o.createdAt) : null;
    if (!at || Number.isNaN(at.getTime())) continue;
    const bucket = byDay.get(ymd.format(at));
    if (!bucket) continue;
    const total = Number(o.totals?.total ?? 0);
    bucket.revenue += total; bucket.orders++;
    revenue += total; paidCount++;
    hours[Number(hourOf.format(at)) % 24]++;
    for (const l of o.items ?? []) {
      const name = String(l.name ?? "Item");
      const row = items.get(name) ?? { quantity: 0, revenue: 0 };
      row.quantity += Number(l.quantity ?? 0); row.revenue += Number(l.price ?? 0) * Number(l.quantity ?? 0);
      items.set(name, row);
    }
  }

  return {
    days: [...byDay].map(([date, v]) => ({ date, revenue: round2(v.revenue), orders: v.orders })),
    hours,
    topItems: [...items].map(([name, v]) => ({ name, quantity: v.quantity, revenue: round2(v.revenue) })).sort((a, b) => b.quantity - a.quantity).slice(0, 8),
    totals: { revenue: round2(revenue), orders: paidCount, average: paidCount ? round2(revenue / paidCount) : 0, unpaid, cancelled },
  };
}
