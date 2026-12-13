// app/api/v1/admin/report/route.ts
import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, parse, plain } from "@/lib/api";
import { slotInstant } from "@/lib/time";

export const dynamic = "force-dynamic";
const r2 = (n: number) => Math.round(n * 100) / 100;

/** End-of-day report for one Manila day: sales, discounts, tax, refunds, best sellers, staff totals and cash drawers. Owner only. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  const { date } = parse(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }), Object.fromEntries(new URL(request.url).searchParams));
  const start = slotInstant(date, "00:00"), end = new Date(start.getTime() + 86_400_000);
  const [os, ss] = await Promise.all([
    adminDb.collection("orders").where("createdAt", ">=", Timestamp.fromDate(start)).where("createdAt", "<", Timestamp.fromDate(end)).limit(2000).get(),
    adminDb.collection("shifts").where("clockIn", ">=", Timestamp.fromDate(start)).where("clockIn", "<", Timestamp.fromDate(end)).limit(100).get(),
  ]);
  const orders = os.docs.map(d => d.data());
  const paid = orders.filter(o => o.paymentStatus === "paid");
  const refundedFull = orders.filter(o => o.paymentStatus === "refunded");
  const sum = (f: (o: Record<string, unknown>) => number) => r2(paid.reduce((n, o) => n + f(o), 0));
  const tot = (o: Record<string, unknown>) => (o.totals ?? {}) as { subtotal?: number; discount?: number; service?: number; tax?: number; total?: number };

  const items = new Map<string, { name: string; qty: number; revenue: number }>();
  const staff = new Map<string, { name: string; orders: number; total: number }>();
  for (const o of paid) {
    for (const l of (o.items ?? []) as { name: string; price: number; quantity: number }[]) {
      const x = items.get(l.name) ?? { name: l.name, qty: 0, revenue: 0 }; x.qty += l.quantity; x.revenue = r2(x.revenue + l.price * l.quantity); items.set(l.name, x);
    }
    const who = String(o.paidByName ?? o.cashierName ?? "Unknown");
    const s = staff.get(who) ?? { name: who, orders: 0, total: 0 }; s.orders++; s.total = r2(s.total + Number(tot(o).total ?? 0)); staff.set(who, s);
  }
  const shifts = ss.docs.map(d => plain({ id: d.id, ...d.data() }) as Record<string, unknown>);
  return Response.json({ data: {
    date, orders: orders.length, paidOrders: paid.length, cancelled: orders.filter(o => o.status === "cancelled").length, fullRefunds: refundedFull.length,
    gross: sum(o => Number(tot(o).subtotal ?? tot(o).total ?? 0)), discounts: sum(o => Number(tot(o).discount ?? 0)), tax: sum(o => Number(tot(o).tax ?? 0)), net: sum(o => Number(tot(o).total ?? 0)),
    service: sum(o => Number(tot(o).service ?? 0)), tips: sum(o => Number(o.tip ?? 0)),
    refunds: r2(orders.reduce((n, o) => n + Number(o.refundedTotal ?? 0), 0)), average: paid.length ? r2(sum(o => Number(tot(o).total ?? 0)) / paid.length) : 0,
    items: [...items.values()].sort((a, b) => b.qty - a.qty).slice(0, 15), staff: [...staff.values()].sort((a, b) => b.total - a.total), shifts,
  } });
});
