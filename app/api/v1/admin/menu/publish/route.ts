// app/api/v1/admin/menu/publish/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { now } from "@/lib/server-utils";
import { revalidatePath } from "next/cache";
import { refreshMenu } from "@/lib/menu-cache";

/** The live menu reads straight from the catalog; publishing records a version and refreshes cached pages. */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request, ["admin"]);
  await adminDb.collection("menuVersions").add({ publishedAt: now(), publishedBy: user.uid });
  await adminDb.collection("auditLogs").add({ action: "menu.publish", actorId: user.uid, createdAt: now() });
  revalidatePath("/menu");
  refreshMenu();
  return Response.json({ data: { published: true } });
});
