// lib/drawer.ts
import { adminDb } from "./firebase-admin";
import { now } from "./server-utils";

export type EntryType = "sale" | "refund" | "extra" | "paid_in" | "paid_out" | "tip";
/** Cash in is positive, cash out is negative. */
export const SIGN: Record<EntryType, 1 | -1> = { sale: 1, extra: 1, paid_in: 1, tip: 1, refund: -1, paid_out: -1 };

/** The shift this staff member is clocked into, if any. */
export async function openShiftFor(uid: string) {
  const q = await adminDb.collection("shifts").where("staffId", "==", uid).where("status", "==", "open").limit(1).get();
  return q.empty ? null : { id: q.docs[0].id, ...q.docs[0].data() } as { id: string } & Record<string, unknown>;
}

/** Records cash that moved through a staff member's drawer. Does nothing when they are not clocked in. */
export async function addDrawerEntry(e: { staffId: string; staffName: string; type: EntryType; amount: number; orderId?: string; reason?: string }) {
  const shift = await openShiftFor(e.staffId);
  if (!shift || e.amount <= 0) return null;
  const ref = adminDb.collection("drawerEntries").doc();
  await ref.set({ shiftId: shift.id, staffId: e.staffId, staffName: e.staffName, type: e.type, amount: Math.round(e.amount * 100) / 100 * SIGN[e.type], orderId: e.orderId ?? null, reason: e.reason ?? null, createdAt: now() });
  return ref.id;
}

export async function shiftTotals(shiftId: string) {
  const snap = await adminDb.collection("drawerEntries").where("shiftId", "==", shiftId).limit(1000).get();
  const by: Record<string, number> = { sale: 0, refund: 0, extra: 0, paid_in: 0, paid_out: 0, tip: 0 };
  let net = 0;
  for (const d of snap.docs) { const x = d.data(); by[String(x.type)] = (by[String(x.type)] ?? 0) + Number(x.amount); net += Number(x.amount); }
  const r = (n: number) => Math.round(n * 100) / 100;
  return { net: r(net), tips: r(by.tip), sales: r(by.sale + by.extra), refunds: r(-by.refund), paidIn: r(by.paid_in), paidOut: r(-by.paid_out), count: snap.size };
}
