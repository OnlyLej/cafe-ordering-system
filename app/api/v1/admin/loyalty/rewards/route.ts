// app/api/v1/admin/loyalty/rewards/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, parse } from "@/lib/api";
import { rewardSchema } from "@/lib/validation";
import { now } from "@/lib/server-utils";

export const dynamic = "force-dynamic";

/** Every reward, including hidden ones, cheapest first. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  const snap = await adminDb.collection("rewards").get();
  const rewards = snap.docs.map(d => ({ id: d.id, name: String(d.data().name ?? ""), points: Number(d.data().points ?? 0), active: d.data().active !== false })).sort((a, b) => a.points - b.points);
  return Response.json({ data: rewards });
});

export const POST = handle(async (request: Request) => {
  const admin = await requireUser(request, ["admin"]);
  const body = parse(rewardSchema, await request.json().catch(() => ({})));
  const ref = adminDb.collection("rewards").doc();
  await ref.set({ ...body, createdAt: now(), createdBy: admin.uid });
  return Response.json({ data: { id: ref.id, ...body } }, { status: 201 });
});
