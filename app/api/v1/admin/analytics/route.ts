// app/api/v1/admin/analytics/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, plain } from "@/lib/api";
import { summarize, type OrderLike } from "@/lib/analytics";

export const dynamic = "force-dynamic";

const cache = new Map<number, { at: number; data: unknown }>();

/** Sales report for the owner: revenue per day, busiest hours, best sellers. `days` is 7, 30 or 90. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  const asked = Number(new URL(request.url).searchParams.get("days"));
  const days = [7, 30, 90].includes(asked) ? asked : 30;
  const hit = cache.get(days);
  if (hit && Date.now() - hit.at < 60_000) return Response.json({ data: hit.data });

  const since = new Date(Date.now() - (days + 1) * 86_400_000);
  const snap = await adminDb.collection("orders").where("createdAt", ">=", since).limit(3000).get();
  const orders = snap.docs.map(d => plain(d.data()) as OrderLike);
  const data = summarize(orders, days);
  cache.set(days, { at: Date.now(), data });
  return Response.json({ data });
});
