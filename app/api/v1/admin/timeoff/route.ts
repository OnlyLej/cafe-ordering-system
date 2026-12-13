// app/api/v1/admin/timeoff/route.ts
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse } from "@/lib/api";
import { now } from "@/lib/server-utils";
import { staffName } from "@/lib/staff";
import { todayManila } from "@/lib/time";

export const dynamic = "force-dynamic";
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Staff request time off. The owner approves or declines. Approved leave blocks scheduling that person. */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request, ["staff", "admin"]);
  const b = parse(z.object({ startDate: ymd, endDate: ymd, reason: z.string().trim().max(120).optional() }), await request.json().catch(() => ({})));
  if (b.endDate < b.startDate) return error("INVALID_REQUEST", "The last day can't be before the first day");
  if (b.startDate < todayManila()) return error("INVALID_REQUEST", "Time off must start today or later");
  const mine = await adminDb.collection("timeOff").where("staffId", "==", user.uid).limit(60).get();
  if (mine.docs.filter(d => d.data().status === "pending").length >= 5) return error("TOO_MANY", "You already have 5 requests waiting. Wait for a decision first.", 429);
  const ref = adminDb.collection("timeOff").doc();
  await ref.set({ ...b, reason: b.reason ?? "", staffId: user.uid, staffName: staffName(user), status: user.role === "admin" ? "approved" : "pending", createdAt: now() });
  return Response.json({ data: { id: ref.id } }, { status: 201 });
});

/** Owner decision. */
export const PATCH = handle(async (request: Request) => {
  const admin = await requireUser(request, ["admin"]);
  const b = parse(z.object({ id: z.string().min(1), status: z.enum(["approved", "declined"]) }), await request.json().catch(() => ({})));
  const ref = adminDb.collection("timeOff").doc(b.id);
  if (!(await ref.get()).exists) return error("NOT_FOUND", "Request not found", 404);
  await ref.update({ status: b.status, decidedBy: admin.uid, decidedAt: now() });
  return Response.json({ data: { id: b.id, status: b.status } });
});

/** Withdraw your own request, or the owner removes any. */
export const DELETE = handle(async (request: Request) => {
  const user = await requireUser(request, ["staff", "admin"]);
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return error("INVALID_REQUEST", "Missing id");
  const ref = adminDb.collection("timeOff").doc(id), s = await ref.get();
  if (!s.exists) return error("NOT_FOUND", "Request not found", 404);
  if (user.role !== "admin" && s.data()!.staffId !== user.uid) return error("FORBIDDEN", "You can only withdraw your own requests", 403);
  await ref.delete();
  return Response.json({ data: { deleted: true } });
});
