// app/api/v1/admin/menu/items/[id]/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, parse, error } from "@/lib/api";
import { itemPatchSchema } from "@/lib/validation";
import { now } from "@/lib/server-utils";
import { FieldValue } from "firebase-admin/firestore";
import { refreshMenu } from "@/lib/menu-cache";

type Ctx = { params: Promise<{ id: string }> };

/** Staff may flip availability (sold out); only the owner may change anything else. */
export const PATCH = handle(async (request: Request, { params }: Ctx) => {
  const user = await requireUser(request, ["staff", "admin"]);
  const { id } = await params;
  const raw = await request.json().catch(() => ({})) as Record<string, unknown>;
  const staffOnly = Object.keys(raw).every(k => k === "available" || k === "stock");
  if (user.role !== "admin" && !staffOnly) return error("FORBIDDEN", "Only the owner can edit item details", 403);
  const body = parse(itemPatchSchema, raw);
  const ref = adminDb.collection("menuItems").doc(id);
  if (!(await ref.get()).exists) return error("NOT_FOUND", "Item not found", 404);
  // null means "clear this field" (remove the photo, stop tracking stock); undefined means "leave it alone".
  const changes = Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined).map(([k, v]) => [k, v === null ? FieldValue.delete() : v]));
  await ref.update({ ...changes, updatedAt: now() });
  refreshMenu();
  return Response.json({ data: { id, ...body } });
});

export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  const user = await requireUser(request, ["admin"]);
  const { id } = await params;
  await adminDb.collection("menuItems").doc(id).delete();
  await adminDb.collection("auditLogs").add({ action: "menu.item.delete", actorId: user.uid, targetId: id, createdAt: now() });
  refreshMenu();
  return Response.json({ data: { deleted: true } });
});
