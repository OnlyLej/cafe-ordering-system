// app/api/v1/admin/loyalty/member/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, plain } from "@/lib/api";
import { findMember } from "@/lib/members";

export const dynamic = "force-dynamic";

/** Owner view of one member: full name, balance and the latest points activity. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  const member = await findMember(new URL(request.url).searchParams.get("code") ?? "");
  if (!member) return error("MEMBER_NOT_FOUND", "No member has that ID", 404);
  const snap = await adminDb.collection("loyaltyTransactions").where("uid", "==", member.uid).limit(100).get();
  const history = snap.docs.map(d => plain(d.data()) as Record<string, unknown>).sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))).slice(0, 10);
  return Response.json({ data: { memberCode: member.memberCode, name: member.fullName || member.name, points: member.points, history } });
});
