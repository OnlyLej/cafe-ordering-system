// app/api/v1/admin/maintenance/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, plain } from "@/lib/api";
import { runCleanup } from "@/lib/cleanup";
import { getGeneral } from "@/lib/settings";
import { now } from "@/lib/server-utils";

export const dynamic = "force-dynamic";

/** When the cleanup last ran and what it removed. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  const d = (await adminDb.collection("settings").doc("maintenance").get()).data();
  return Response.json({ data: { lastRunAt: d?.lastRunAt ?? null, lastResult: d?.lastResult ?? null } });
});

/** "Clean up now" button. */
export const POST = handle(async (request: Request) => {
  const admin = await requireUser(request, ["admin"]);
  const result = await runCleanup(await getGeneral());
  await adminDb.collection("auditLogs").add({ action: "maintenance.cleanup", actorId: admin.uid, targetId: "maintenance", createdAt: now() });
  return Response.json({ data: plain(result) });
});
