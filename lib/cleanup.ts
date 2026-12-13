// lib/cleanup.ts
/**
 * Keeps Firestore small. Runs once a day from a cron, from the admin "Clean up now" button, or lazily when
 * staff open the dashboard. Every rule is controlled by `settings/general.retention`.
 *  - reservations: deleted N days after their date
 *  - orders: cut down to a minimal record after N days (date, total, items, payment), optionally deleted later
 *  - song requests: finished ones are deleted straight away; stuck ones are swept here
 *  - audit logs: deleted after 90 days
 *  - shifts and cash-drawer entries: deleted after `shiftDays`; waitlist entries after 24 hours
 */
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebase-admin";
import type { General } from "./general";
import { todayManila } from "./time";
import { compactedOrder } from "./compact";

const DAY = 86_400_000;
export type CleanupResult = { reservations: number; ordersCompacted: number; ordersDeleted: number; songs: number; auditLogs: number; shifts: number; waitlist: number; schedule: number; feedback: number };

async function deleteAll(docs: FirebaseFirestore.QueryDocumentSnapshot[]) {
  for (let i = 0; i < docs.length; i += 400) {
    const batch = adminDb.batch();
    for (const d of docs.slice(i, i + 400)) batch.delete(d.ref);
    await batch.commit();
  }
  return docs.length;
}

/** Drains a query that gets shorter as documents are deleted, at most `rounds` pages at a time. */
async function drain(make: () => FirebaseFirestore.Query, rounds = 5) {
  let total = 0;
  for (let i = 0; i < rounds; i++) {
    const snap = await make().limit(400).get();
    if (snap.empty) break;
    total += await deleteAll(snap.docs);
    if (snap.size < 400) break;
  }
  return total;
}

const DROP = ["stockLines", "startedBy", "paidBy", "updatedBy", "tendered", "change", "memberCode", "linkedBy", "reservationId", "preparingAt", "readyAt", "completedAt", "cancelledAt", "note", "table", "discount", "voidReason", "cashierName", "baristaId", "baristaName", "paidByName", "revisions", "feedbackCode", "rated"];

async function compactOrders(days: number) {
  const mref = adminDb.collection("settings").doc("maintenance");
  const cutoff = Timestamp.fromMillis(Date.now() - days * DAY);
  const from = ((await mref.get()).data()?.ordersCompactedUpTo as Timestamp | undefined) ?? Timestamp.fromMillis(0);
  let count = 0, upTo = from;
  for (let round = 0; round < 5; round++) {
    const snap = await adminDb.collection("orders").where("createdAt", ">", upTo).where("createdAt", "<", cutoff).orderBy("createdAt").limit(400).get();
    if (snap.empty) break;
    const batch = adminDb.batch();
    for (const d of snap.docs) {
      const x = d.data();
      if (x.compacted === true) continue;
      const patch: Record<string, unknown> = { ...compactedOrder(x), "totals.subtotal": FieldValue.delete(), "totals.tax": FieldValue.delete() };
      for (const k of DROP) if (k in x) patch[k] = FieldValue.delete();
      batch.update(d.ref, patch); count++;
    }
    await batch.commit();
    upTo = snap.docs[snap.docs.length - 1].data().createdAt as Timestamp;
    if (snap.size < 400) break;
  }
  if (upTo !== from) await mref.set({ ordersCompactedUpTo: upTo }, { merge: true });
  return count;
}

export async function runCleanup(g: General): Promise<CleanupResult> {
  const r = g.retention;
  const out: CleanupResult = { reservations: 0, ordersCompacted: 0, ordersDeleted: 0, songs: 0, auditLogs: 0, shifts: 0, waitlist: 0, schedule: 0, feedback: 0 };

  if (r.reservationDays > 0) {
    const cutoff = new Date(new Date(`${todayManila()}T00:00:00Z`).getTime() - r.reservationDays * DAY).toISOString().slice(0, 10);
    out.reservations = await drain(() => adminDb.collection("reservations").where("date", "<", cutoff));
  }
  if (r.orderCompactDays > 0) out.ordersCompacted = await compactOrders(r.orderCompactDays);
  if (r.orderDeleteDays > 0) {
    const cutoff = Timestamp.fromMillis(Date.now() - r.orderDeleteDays * DAY);
    out.ordersDeleted = await drain(() => adminDb.collection("orders").where("createdAt", "<", cutoff));
  }
  out.songs += await drain(() => adminDb.collection("songRequests").where("status", "in", ["played", "cancelled", "rejected"]), 3);
  out.songs += await drain(() => adminDb.collection("songRequests").where("createdAt", "<", Timestamp.fromMillis(Date.now() - r.songStaleHours * 3600_000)), 3);
  out.auditLogs = await drain(() => adminDb.collection("auditLogs").where("createdAt", "<", Timestamp.fromMillis(Date.now() - 90 * DAY)), 3);

  const shiftCut = Timestamp.fromMillis(Date.now() - r.shiftDays * DAY);
  out.shifts = await drain(() => adminDb.collection("drawerEntries").where("createdAt", "<", shiftCut), 3) + await drain(() => adminDb.collection("shifts").where("clockIn", "<", shiftCut), 3);
  const schedCut = new Date(Date.now() - r.shiftDays * DAY).toISOString().slice(0, 10);
  out.schedule = await drain(() => adminDb.collection("schedule").where("date", "<", schedCut), 3) + await drain(() => adminDb.collection("timeOff").where("endDate", "<", schedCut), 3);
  out.feedback = await drain(() => adminDb.collection("feedback").where("createdAt", "<", Timestamp.fromMillis(Date.now() - r.feedbackDays * DAY)), 3);
  out.waitlist = await drain(() => adminDb.collection("waitlist").where("createdAt", "<", Timestamp.fromMillis(Date.now() - 24 * 3600_000)), 3);

  await adminDb.collection("settings").doc("maintenance").set({ lastRunAt: Date.now(), lastResult: out }, { merge: true });
  return out;
}

/** Runs the cleanup at most once every 24 hours. Cheap to call: one document read when nothing is due. */
export async function maybeCleanup(g: General) {
  const last = Number((await adminDb.collection("settings").doc("maintenance").get()).data()?.lastRunAt ?? 0);
  if (Date.now() - last < DAY) return null;
  try { return await runCleanup(g); } catch (e) { console.error("cleanup", e); return null; }
}
