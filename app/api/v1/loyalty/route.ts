import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error } from "@/lib/api";

/** Returns the signed-in user's points balance, active rewards, and recent loyalty activity. */
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const uid = user.uid;
    const [userSnap, rewardsSnap, txSnap, settingsSnap] = await Promise.all([
      adminDb.collection("users").doc(uid).get(),
      adminDb.collection("rewards").where("active", "==", true).get(),
      adminDb.collection("loyaltyTransactions").where("uid", "==", uid).orderBy("createdAt", "desc").limit(20).get(),
      adminDb.collection("settings").doc("general").get(),
    ]);
    const points = Number(userSnap.data()?.points ?? 0);
    const pointsPerPeso = Number(settingsSnap.data()?.pointsPerPeso ?? 100);
    const rewards = (rewardsSnap.docs.map(d => ({ id: d.id, name: String(d.data()?.name ?? ""), points: Number(d.data()?.points ?? 0), active: Boolean(d.data()?.active ?? true) })) as Array<{ id: string; name: string; points: number; active: boolean }>).sort((a, b) => Number(a.points ?? 0) - Number(b.points ?? 0));
    const transactions = txSnap.docs.map(d => { const data = d.data(); return { ...data, createdAt: data.createdAt?.toDate?.() ?? data.createdAt }; });
    return Response.json({ data: { uid, points, pointsPerPeso, rewards, transactions } });
  } catch (e) {
    if (e instanceof Response) return e;
    return error("SERVER_ERROR", "Could not load your loyalty card", 500);
  }
}