// app/api/v1/admin/loyalty/rewards/[id]/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse } from "@/lib/api";
import { rewardSchema } from "@/lib/validation";
import { now } from "@/lib/server-utils";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (request: Request, { params }: Ctx) => {
  const admin = await requireUser(request, ["admin"]);
  const { id } = await params;
  const body = parse(rewardSchema.partial(), await request.json().catch(() => ({})));
  const ref = adminDb.collection("rewards").doc(id);
  if (!(await ref.get()).exists) return error("NOT_FOUND", "Reward not found", 404);
  await ref.update({ ...body, updatedAt: now(), updatedBy: admin.uid });
  return Response.json({ data: { id, ...body } });
});

/** Deleting is safe: past redemptions keep the reward name in the points history. */
export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  await requireUser(request, ["admin"]);
  const { id } = await params;
  await adminDb.collection("rewards").doc(id).delete();
  return Response.json({ data: { deleted: true } });
});
