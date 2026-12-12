// app/api/v1/account/route.ts
import { getAuth } from "firebase-admin/auth";
import { adminDb } from "@/lib/firebase-admin";
import { error, handle } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { now } from "@/lib/server-utils";

export const dynamic = "force-dynamic";

async function purge(collection: string, uid: string, mode: "delete" | "anonymize") {
  const snap = await adminDb.collection(collection).where("uid", "==", uid).limit(500).get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = adminDb.batch();
    for (const d of snap.docs.slice(i, i + 400)) {
      if (mode === "delete") batch.delete(d.ref);
      else batch.update(d.ref, { uid: null, hiddenByCustomer: true });
    }
    await batch.commit();
  }
  return snap.size;
}

/**
 * Permanently deletes the signed-in customer's account and personal data.
 * Orders stay as anonymous sales records. Needs a sign-in from the last 5 minutes, and owners can't delete themselves.
 */
export const DELETE = handle(async (request: Request) => {
  const user = await requireUser(request);
  if (user.role === "admin") return error("OWNER_ACCOUNT", "The owner account can't be deleted here. Give the owner role to someone else first.", 409);
  if (!(await rateLimit(`delete-account:${user.uid}`, 3, 3_600_000))) return error("RATE_LIMITED", "Too many attempts. Try again later.", 429);
  const authTime = Number((user as { auth_time?: number }).auth_time ?? 0) * 1000;
  if (Date.now() - authTime > 5 * 60_000) return error("REAUTH_REQUIRED", "Please confirm it's you by signing in again.", 401);

  const confirm = (await request.json().catch(() => ({}))) as { confirm?: string };
  if (confirm.confirm !== "DELETE") return error("CONFIRM_REQUIRED", "Type DELETE to confirm", 400);

  // Open reservations are cancelled first so the table is released, then the personal records go.
  const open = await adminDb.collection("reservations").where("uid", "==", user.uid).limit(200).get();
  for (const d of open.docs) if (["pending", "confirmed"].includes(String(d.data().status))) await d.ref.update({ status: "cancelled", cancelledAt: now() });
  await purge("reservations", user.uid, "delete");
  await purge("songRequests", user.uid, "delete");
  await purge("loyaltyTransactions", user.uid, "delete");
  await purge("orders", user.uid, "anonymize");
  const memberCode = (await adminDb.collection("users").doc(user.uid).get()).data()?.memberCode;
  if (memberCode) await adminDb.collection("memberCodes").doc(String(memberCode)).delete();
  await adminDb.collection("users").doc(user.uid).delete();
  await adminDb.collection("auditLogs").add({ action: "account.delete", actorId: user.uid, targetId: user.uid, createdAt: now() });
  await getAuth().deleteUser(user.uid);
  return Response.json({ data: { deleted: true } });
});
