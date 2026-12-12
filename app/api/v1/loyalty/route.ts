// app/api/v1/loyalty/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, plain } from "@/lib/api";
import { ensureMember, getProgram } from "@/lib/members";

export const dynamic = "force-dynamic";

/** Points balance, member ID, earning rules, active rewards, and recent activity for the signed-in customer. */
export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  const memberCode = await ensureMember(user.uid, { name: (user as { name?: string }).name, email: user.email });
  const [userSnap, rewardsSnap, txSnap, program] = await Promise.all([
    adminDb.collection("users").doc(user.uid).get(),
    adminDb.collection("rewards").get(),
    adminDb.collection("loyaltyTransactions").where("uid", "==", user.uid).limit(100).get(),
    getProgram(),
  ]);
  const rewards = rewardsSnap.docs.map(d => ({ id: d.id, name: String(d.data().name ?? ""), points: Number(d.data().points ?? 0), active: d.data().active !== false }))
    .filter(r => r.active).sort((a, b) => a.points - b.points);
  const transactions = txSnap.docs.map(d => plain(d.data()) as Record<string, unknown>)
    .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))).slice(0, 20);
  return Response.json({ data: { uid: user.uid, memberCode, points: Number(userSnap.data()?.points ?? 0), pesosPerPoint: program.pesosPerPoint, program, rewards, transactions } });
});
