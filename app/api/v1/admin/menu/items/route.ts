// app/api/v1/admin/menu/items/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, parse, plain } from "@/lib/api";
import { itemSchema } from "@/lib/validation";
import { now } from "@/lib/server-utils";
import { refreshMenu } from "@/lib/menu-cache";

export const dynamic = "force-dynamic";

/** Every item, including hidden and sold-out ones, for the menu manager. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  const snap = await adminDb.collection("menuItems").get();
  return Response.json({ data: snap.docs.map(d => plain({ id: d.id, ...d.data() })) });
});

export const POST = handle(async (request: Request) => {
  const user = await requireUser(request, ["admin"]);
  const body = parse(itemSchema, await request.json().catch(() => ({})));
  const ref = adminDb.collection("menuItems").doc();
  const fields = Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined && v !== null));
  await ref.set({ ...fields, createdAt: now(), updatedAt: now() });
  await adminDb.collection("auditLogs").add({ action: "menu.item.create", actorId: user.uid, targetId: ref.id, createdAt: now() });
  refreshMenu();
  return Response.json({ data: { id: ref.id, ...body } }, { status: 201 });
});
