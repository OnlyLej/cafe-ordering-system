// app/api/v1/admin/settings/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, parse } from "@/lib/api";
import { generalSettingsSchema } from "@/lib/validation";
import { normalizeGeneral } from "@/lib/general";
import { refreshSettings } from "@/lib/settings";
import { now } from "@/lib/server-utils";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  const snap = await adminDb.collection("settings").doc("general").get();
  return Response.json({ data: normalizeGeneral(snap.data()) });
});

/** Saves cafe settings. Other keys in the same document (like the old points setting) are left alone. */
export const PUT = handle(async (request: Request) => {
  const admin = await requireUser(request, ["admin"]);
  const body = normalizeGeneral(parse(generalSettingsSchema, await request.json().catch(() => ({}))) as unknown as Record<string, unknown>);
  await adminDb.collection("settings").doc("general").set({ ...body, updatedAt: now(), updatedBy: admin.uid }, { merge: true });
  await adminDb.collection("auditLogs").add({ action: "settings.update", actorId: admin.uid, targetId: "general", createdAt: now() });
  refreshSettings();
  return Response.json({ data: body });
});
