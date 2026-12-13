// app/api/v1/admin/waitlist/route.ts
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse, plain } from "@/lib/api";
import { now } from "@/lib/server-utils";

export const dynamic = "force-dynamic";

/** Parties waiting, oldest first. Includes phone numbers, so staff only. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  const snap = await adminDb.collection("waitlist").where("status", "in", ["waiting", "notified"]).limit(200).get();
  const rows = snap.docs.map(d => { const { token: _t, ...x } = plain({ id: d.id, ...d.data() }) as Record<string, unknown>; return x; }).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  return Response.json({ data: rows });
});

const body = z.object({ id: z.string().min(1), status: z.enum(["waiting", "notified", "left"]) });

/** Notify a party, or take them off the list. */
export const PATCH = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  const { id, status } = parse(body, await request.json().catch(() => ({})));
  const ref = adminDb.collection("waitlist").doc(id);
  if (!(await ref.get()).exists) return error("NOT_FOUND", "Not found", 404);
  await ref.update({ status, ...(status === "notified" ? { notifiedAt: now() } : {}) });
  return Response.json({ data: { id, status } });
});

/** Staff add a walk-in party to the list. */
export const POST = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  const b = parse(z.object({ name: z.string().trim().min(1).max(60), phone: z.string().trim().max(30).default(""), partySize: z.number().int().min(1).max(100) }), await request.json().catch(() => ({})));
  const ref = adminDb.collection("waitlist").doc();
  await ref.set({ ...b, token: null, status: "waiting", createdAt: now(), addedByStaff: true });
  return Response.json({ data: { id: ref.id } }, { status: 201 });
});
