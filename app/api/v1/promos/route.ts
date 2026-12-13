// app/api/v1/promos/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { handle, plain } from "@/lib/api";
import { manilaNow } from "@/lib/time";
import type { Promo } from "@/lib/promos";

/** Promos running today (any time window), for the home page banner and the menu. No secrets in here. */
export const GET = handle(async () => {
  const snap = await adminDb.collection("promos").where("active", "==", true).limit(50).get();
  const date = manilaNow().toISOString().slice(0, 10);
  const out = snap.docs.map(d => plain({ id: d.id, ...d.data() }) as unknown as Promo).filter(p => (!p.days.length || p.days.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) && (!p.startDate || date >= p.startDate) && (!p.endDate || date <= p.endDate));
  return Response.json({ data: out.map(({ id, name, type, value, from, to, minSpend }) => ({ id, name, type, value, from, to, minSpend })) }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
});
