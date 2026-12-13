// app/api/v1/admin/tables/route.ts
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, parse, plain } from "@/lib/api";
import { now } from "@/lib/server-utils";

export const dynamic = "force-dynamic";

/** The floor plan with each table's live status. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  const snap = await adminDb.collection("tables").limit(200).get();
  const rows = snap.docs.map(d => plain({ id: d.id, ...d.data() }) as Record<string, unknown>).sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true }));
  return Response.json({ data: rows });
});

const layout = z.object({ tables: z.array(z.object({
  id: z.string().max(40).optional(), name: z.string().trim().min(1).max(20), seats: z.number().int().min(1).max(30),
  x: z.number().min(0).max(100), y: z.number().min(0).max(100), shape: z.enum(["round", "square", "wide"]), active: z.boolean(),
})).max(120) });

/** Owner saves the floor plan: tables are added, moved, renamed or removed. Live seating info on kept tables is left alone. */
export const PUT = handle(async (request: Request) => {
  const admin = await requireUser(request, ["admin"]);
  const { tables } = parse(layout, await request.json().catch(() => ({})));
  const existing = await adminDb.collection("tables").limit(200).get();
  const keep = new Set(tables.filter(t => t.id).map(t => t.id));
  const batch = adminDb.batch();
  for (const d of existing.docs) if (!keep.has(d.id)) batch.delete(d.ref);
  for (const t of tables) {
    const { id, ...data } = t;
    const ref = id ? adminDb.collection("tables").doc(id) : adminDb.collection("tables").doc();
    batch.set(ref, id ? data : { ...data, status: "free", createdAt: now() }, { merge: true });
  }
  await batch.commit();
  await adminDb.collection("auditLogs").add({ action: "tables.update", actorId: admin.uid, targetId: "tables", createdAt: now() });
  const snap = await adminDb.collection("tables").limit(200).get();
  return Response.json({ data: snap.docs.map(d => plain({ id: d.id, ...d.data() })) });
});
