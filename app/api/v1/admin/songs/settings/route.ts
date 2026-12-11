import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, parse } from "@/lib/api";
import { songSettingsSchema } from "@/lib/validation";
import { getSettings } from "@/lib/songs";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  return Response.json({ data: await getSettings() });
});

export const PATCH = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  const next = parse(songSettingsSchema, { ...(await getSettings()), ...(await request.json().catch(() => ({}))) });
  await adminDb.collection("songSettings").doc("default").set(next);
  return Response.json({ data: next });
});
