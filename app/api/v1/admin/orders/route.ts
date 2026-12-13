// app/api/v1/admin/orders/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, plain } from "@/lib/api";
import { OPEN_STATUSES, normalizeStatus } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** Open orders for the kitchen screen, oldest first. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  // ?scope=paid: today's paid orders, for refunds and edits.
  if (new URL(request.url).searchParams.get("scope") === "paid") {
    const start = new Date(Date.now() - 18 * 3600_000);
    const s = await adminDb.collection("orders").where("createdAt", ">=", start).limit(300).get();
    const rows = s.docs.map(d => plain({ id: d.id, ...d.data() }) as Record<string, unknown>).filter(o => o.paymentStatus === "paid" && o.status !== "cancelled")
      .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))).map(({ stockLines: _s, startedBy: _b, ...o }) => o);
    return Response.json({ data: rows });
  }
  const since = new Date(Date.now() - 24 * 3600_000);
  const snap = await adminDb.collection("orders").where("createdAt", ">=", since).limit(300).get();
  const orders = snap.docs
    .map(d => plain({ id: d.id, ...d.data() }) as Record<string, unknown>)
    .map(o => ({ ...o, status: normalizeStatus(String(o.status ?? "")) }) as Record<string, unknown>)
    .filter(o => (OPEN_STATUSES as readonly string[]).includes(String(o.status)))
    .sort((a, b) => String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")))
    .map(({ stockLines: _s, startedBy: _b, ...o }) => o);
  return Response.json({ data: orders });
});
