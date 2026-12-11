// app/api/v1/orders/board/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { handle } from "@/lib/api";
import { OPEN_STATUSES, normalizeStatus, shortId } from "@/lib/orders";

export const dynamic = "force-dynamic";

let cache: { at: number; data: unknown } | null = null;

/** Public order board for the screen at the counter. Only short order numbers and status are exposed, never names. */
export const GET = handle(async () => {
  if (cache && Date.now() - cache.at < 3000) return Response.json({ data: cache.data });
  const since = new Date(Date.now() - 12 * 3600_000);
  const snap = await adminDb.collection("orders").where("createdAt", ">=", since).limit(300).get();
  const open = snap.docs
    .map(d => ({ d, x: d.data() }))
    .filter(({ x }) => (OPEN_STATUSES as readonly string[]).includes(normalizeStatus(String(x.status))))
    .sort((a, b) => Number(a.x.createdAt?.toMillis?.() ?? 0) - Number(b.x.createdAt?.toMillis?.() ?? 0))
    .map(({ d, x }) => ({ id: shortId(d.id), status: normalizeStatus(String(x.status)), items: ((x.items ?? []) as { quantity?: number }[]).reduce((n, l) => n + Number(l.quantity ?? 0), 0) }));
  const data = { preparing: open.filter(o => o.status !== "ready"), ready: open.filter(o => o.status === "ready") };
  cache = { at: Date.now(), data };
  return Response.json({ data }, { headers: { "Cache-Control": "no-store" } });
});
