// app/api/v1/admin/loyalty/program/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, parse } from "@/lib/api";
import { programSchema } from "@/lib/validation";
import { getProgram } from "@/lib/members";
import { now } from "@/lib/server-utils";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  return Response.json({ data: await getProgram() });
});

/** Saves the points rules. They apply to the next payment, and past points are never recalculated. */
export const PUT = handle(async (request: Request) => {
  const admin = await requireUser(request, ["admin"]);
  const body = parse(programSchema, await request.json().catch(() => ({})));
  await adminDb.collection("settings").doc("loyalty").set({ ...body, updatedAt: now(), updatedBy: admin.uid });
  await adminDb.collection("auditLogs").add({ action: "loyalty.program", actorId: admin.uid, targetId: "loyalty", createdAt: now() });
  return Response.json({ data: await getProgram() });
});
