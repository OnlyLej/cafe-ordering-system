import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, plain } from "@/lib/api";
import { slotInstant, todayManila } from "@/lib/time";
import { maybeCleanup } from "@/lib/cleanup";
import { getGeneral } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Today at a glance for staff: reservations, sales and songs waiting. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  const today = todayManila();
  // Housekeeping rides along with the dashboard: it only does work once a day.
  await maybeCleanup(await getGeneral());
  const start = slotInstant(today, "00:00");
  const [resSnap, orderSnap, pendingSnap] = await Promise.all([
    adminDb.collection("reservations").where("date", "==", today).limit(200).get(),
    adminDb.collection("orders").where("createdAt", ">=", start).limit(500).get(),
    adminDb.collection("songRequests").where("status", "==", "pending").limit(100).get(),
  ]);
  const general = await getGeneral();
  let lowStock: { id: string; name: string; stock: number }[] = [];
  if (general.lowStockThreshold > 0) {
    const m = await adminDb.collection("menuItems").limit(400).get();
    lowStock = m.docs.map(d => ({ id: d.id, name: String(d.data().name), stock: d.data().stock as unknown, off: d.data().available === false }))
      .filter((x): x is { id: string; name: string; stock: number; off: boolean } => typeof x.stock === "number" && x.stock <= general.lowStockThreshold && !x.off)
      .map(({ id, name, stock }) => ({ id, name, stock })).sort((a, b) => a.stock - b.stock).slice(0, 12);
  }
  const reservations = resSnap.docs.map(d => { const { guestToken: _g, ...x } = plain(d.data()) as Record<string, unknown>; return { id: d.id, ...x } as Record<string, unknown>; })
    .sort((a, b) => String(a.time).localeCompare(String(b.time)));
  const orders = orderSnap.docs.map(d => d.data());
  const paid = orders.filter(o => o.paymentStatus === "paid");
  return Response.json({ data: {
    date: today, reservations,
    orders: { total: orders.length, open: orders.length - paid.length, paid: paid.length },
    revenue: Math.round(paid.reduce((s, o) => s + Number(o.totals?.total ?? 0), 0) * 100) / 100,
    pendingSongs: pendingSnap.size, lowStock,
  } });
});
