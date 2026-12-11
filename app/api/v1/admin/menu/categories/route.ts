// app/api/v1/admin/menu/categories/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, parse, plain } from "@/lib/api";
import { categorySchema } from "@/lib/validation";
import { now } from "@/lib/server-utils";
import { refreshMenu } from "@/lib/menu-cache";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  const snap = await adminDb.collection("menuCategories").get();
  const rows = snap.docs.map(d => plain({ id: d.id, ...d.data() }) as Record<string, unknown>);
  return Response.json({ data: rows.sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0)) });
});

export const POST = handle(async (request: Request) => {
  const user = await requireUser(request, ["admin"]);
  const body = parse(categorySchema, await request.json().catch(() => ({})));
  const ref = adminDb.collection("menuCategories").doc();
  await ref.set({ ...body, createdAt: now(), updatedAt: now() });
  await adminDb.collection("auditLogs").add({ action: "menu.category.create", actorId: user.uid, targetId: ref.id, createdAt: now() });
  refreshMenu();
  return Response.json({ data: { id: ref.id, ...body } }, { status: 201 });
});
