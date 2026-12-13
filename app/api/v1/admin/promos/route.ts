// app/api/v1/admin/promos/route.ts
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, parse, plain } from "@/lib/api";
import { now } from "@/lib/server-utils";

export const dynamic = "force-dynamic";
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const list = z.object({ promos: z.array(z.object({
  id: z.string().max(40).optional(), name: z.string().trim().min(2).max(40), type: z.enum(["percent", "amount"]), value: z.number().positive().max(100000),
  days: z.array(z.number().int().min(0).max(6)).max(7), from: hhmm.optional(), to: hhmm.optional(), startDate: ymd.optional(), endDate: ymd.optional(), minSpend: z.number().min(0).max(100000).optional(), active: z.boolean(),
}).refine(p => p.type === "amount" || p.value <= 100, "A percent promo can't be more than 100").refine(p => !p.from || !p.to || p.to > p.from, "The end time must be after the start time")).max(40) });

/** All promos, staff can read (the POS shows them). */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  const snap = await adminDb.collection("promos").limit(100).get();
  return Response.json({ data: snap.docs.map(d => plain({ id: d.id, ...d.data() })) });
});

/** The owner saves the whole list. Promos missing from the list are deleted. */
export const PUT = handle(async (request: Request) => {
  const admin = await requireUser(request, ["admin"]);
  const { promos } = parse(list, await request.json().catch(() => ({})));
  const existing = await adminDb.collection("promos").limit(100).get();
  const keep = new Set(promos.filter(p => p.id).map(p => p.id));
  const batch = adminDb.batch();
  for (const d of existing.docs) if (!keep.has(d.id)) batch.delete(d.ref);
  for (const { id, ...p } of promos) batch.set(id ? adminDb.collection("promos").doc(id) : adminDb.collection("promos").doc(), { ...p, updatedAt: now() }, { merge: false });
  await batch.commit();
  await adminDb.collection("auditLogs").add({ action: "promos.update", actorId: admin.uid, targetId: "promos", createdAt: now() });
  const snap = await adminDb.collection("promos").limit(100).get();
  return Response.json({ data: snap.docs.map(d => plain({ id: d.id, ...d.data() })) });
});
