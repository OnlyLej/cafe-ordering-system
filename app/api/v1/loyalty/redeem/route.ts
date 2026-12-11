import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error } from "@/lib/api";
import { now } from "@/lib/server-utils";
import { z } from "zod";

const body = z.object({ rewardId: z.string().min(1) });

/** Redeems an active reward, deducting its point cost atomically and recording the ledger entry. */
export async function POST(request: Request) {
  let user;
  try { user = await requireUser(request); } catch (e) { if (e instanceof Response) return e; throw e; }
  let parsed;
  try { parsed = body.parse(await request.json()); } catch { return error("INVALID_REQUEST", "rewardId is required"); }
  const rewardRef = adminDb.collection("rewards").doc(parsed.rewardId);
  const userRef = adminDb.collection("users").doc(user.uid);
  try {
    const result = await adminDb.runTransaction(async tx => {
      const rewardSnap = await tx.get(rewardRef);
      if (!rewardSnap.exists) throw new Error("REWARD_NOT_FOUND");
      const reward = rewardSnap.data()!;
      if (reward.active === false) throw new Error("REWARD_INACTIVE");
      const cost = Number(reward.points ?? 0);
      const userSnap = await tx.get(userRef);
      const points = Number(userSnap.data()?.points ?? 0);
      if (points < cost) throw new Error("INSUFFICIENT_POINTS");
      const balanceAfter = points - cost;
      tx.set(userRef, { points: balanceAfter }, { merge: true });
      const ledgerRef = adminDb.collection("loyaltyTransactions").doc();
      tx.set(ledgerRef, { uid: user.uid, type: "redeem", rewardId: rewardRef.id, rewardName: String(reward.name ?? "Reward"), points: -cost, balanceAfter, redeemedAt: now(), createdAt: now() });
      return { balanceAfter, rewardName: String(reward.name ?? "Reward"), cost };
    });
    return Response.json({ data: result });
  } catch (e) {
    if (e instanceof Response) return e;
    if (e instanceof Error) {
      if (e.message === "REWARD_NOT_FOUND") return error("NOT_FOUND", "Reward not found", 404);
      if (e.message === "REWARD_INACTIVE") return error("REWARD_INACTIVE", "That reward is no longer available", 409);
      if (e.message === "INSUFFICIENT_POINTS") return error("INSUFFICIENT_POINTS", "Not enough points for this reward", 409);
    }
    return error("SERVER_ERROR", "Could not redeem the reward", 500);
  }
}