// app/api/v1/admin/feedback/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, plain } from "@/lib/api";

export const dynamic = "force-dynamic";
const avg = (a: number[]) => (a.length ? Math.round((a.reduce((s, n) => s + n, 0) / a.length) * 100) / 100 : 0);

/** Ratings summary, per-person averages and the latest comments. Owner only. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  const snap = await adminDb.collection("feedback").orderBy("createdAt", "desc").limit(300).get();
  const rows = snap.docs.map(d => plain({ id: d.id, ...d.data() }) as { id: string; rating: number; comment: string; cashierName: string | null; baristaName: string | null; items: string[]; createdAt: string });
  const dist = [1, 2, 3, 4, 5].map(n => rows.filter(r => r.rating === n).length);
  const group = (key: "cashierName" | "baristaName") => {
    const m = new Map<string, number[]>();
    for (const r of rows) if (r[key]) m.set(r[key]!, [...(m.get(r[key]!) ?? []), r.rating]);
    return [...m.entries()].map(([name, a]) => ({ name, count: a.length, average: avg(a) })).sort((a, b) => b.average - a.average);
  };
  return Response.json({ data: { count: rows.length, average: avg(rows.map(r => r.rating)), distribution: dist, baristas: group("baristaName"), cashiers: group("cashierName"), recent: rows.slice(0, 60) } });
});
