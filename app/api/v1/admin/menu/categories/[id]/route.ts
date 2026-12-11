// app/api/v1/admin/menu/categories/[id]/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, parse, error } from "@/lib/api";
import { categoryPatchSchema } from "@/lib/validation";
import { now } from "@/lib/server-utils";
import { refreshMenu } from "@/lib/menu-cache";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (request: Request, { params }: Ctx) => {
  await requireUser(request, ["admin"]);
  const { id } = await params;
  const body = parse(categoryPatchSchema, await request.json().catch(() => ({})));
  await adminDb.collection("menuCategories").doc(id).update({ ...body, updatedAt: now() });
  refreshMenu();
  return Response.json({ data: { id, ...body } });
});

export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  await requireUser(request, ["admin"]);
  const { id } = await params;
  const used = await adminDb.collection("menuItems").where("categoryId", "==", id).limit(1).get();
  if (!used.empty) return error("CATEGORY_IN_USE", "Move or delete this category's items first", 409);
  await adminDb.collection("menuCategories").doc(id).delete();
  refreshMenu();
  return Response.json({ data: { deleted: true } });
});
