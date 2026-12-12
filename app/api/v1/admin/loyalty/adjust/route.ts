// app/api/v1/admin/loyalty/adjust/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse } from "@/lib/api";
import { adjustSchema } from "@/lib/validation";
import { findMember } from "@/lib/members";
import { now } from "@/lib/server-utils";

/** Owner adds or removes points by hand (a correction, a gift). The reason is saved in the member's history and the audit log. */
export const POST = handle(async (request: Request) => {
  const admin = await requireUser(request, ["admin"]);
  const { memberCode, points, reason } = parse(adjustSchema, await request.json().catch(() => ({})));
  const member = await findMember(memberCode);
  if (!member) return error("MEMBER_NOT_FOUND", "No member has that ID", 404);
  const userRef = adminDb.collection("users").doc(member.uid);
  try {
    const balanceAfter = await adminDb.runTransaction(async tx => {
      const current = Number((await tx.get(userRef)).data()?.points ?? 0);
      if (current + points < 0) throw new Error("NEGATIVE");
      const next = current + points;
      tx.set(userRef, { points: next }, { merge: true });
      tx.set(adminDb.collection("loyaltyTransactions").doc(), { uid: member.uid, type: "adjust", reason, points, balanceAfter: next, staffId: admin.uid, createdAt: now() });
      tx.set(adminDb.collection("auditLogs").doc(), { action: "loyalty.adjust", actorId: admin.uid, targetId: member.uid, detail: { points, reason }, createdAt: now() });
      return next;
    });
    return Response.json({ data: { memberCode: member.memberCode, balanceAfter } });
  } catch (e) {
    if (e instanceof Error && e.message === "NEGATIVE") return error("NEGATIVE_BALANCE", "That would take the balance below zero", 409);
    throw e;
  }
});
