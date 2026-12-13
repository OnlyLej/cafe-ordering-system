// app/api/v1/admin/schedule/route.ts
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse, plain } from "@/lib/api";
import { now } from "@/lib/server-utils";

export const dynamic = "force-dynamic";
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const addDays = (d: string, n: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

/** The team schedule for a date range, plus who is off. Everyone on staff can read it; only the owner changes it. */
export const GET = handle(async (request: Request) => {
  const user = await requireUser(request, ["staff", "admin"]);
  const u = new URL(request.url);
  const from = ymd.parse(u.searchParams.get("from") ?? ""), to = ymd.parse(u.searchParams.get("to") ?? "");
  if (to < from || addDays(from, 45) < to) return error("INVALID_REQUEST", "Pick a range of up to 45 days");
  const [sh, off] = await Promise.all([
    adminDb.collection("schedule").where("date", ">=", from).where("date", "<=", to).limit(600).get(),
    adminDb.collection("timeOff").where("endDate", ">=", from).limit(300).get(),
  ]);
  const shifts = sh.docs.map(d => plain({ id: d.id, ...d.data() }) as Record<string, unknown>).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
  const timeOff = off.docs.map(d => plain({ id: d.id, ...d.data() }) as Record<string, unknown>)
    .filter(t => String(t.startDate) <= to && (t.status === "approved" || user.role === "admin" || t.staffId === user.uid));
  return Response.json({ data: { shifts, timeOff, me: user.uid } });
});

const create = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), date: ymd, staffId: z.string().min(1).max(128), staffName: z.string().trim().min(1).max(40), start: hhmm, end: hhmm, role: z.enum(["Cashier", "Barista", "Floor", "Kitchen", "Opener", "Closer"]).optional(), note: z.string().trim().max(80).optional(), force: z.boolean().optional() }),
  z.object({ action: z.literal("copyWeek"), from: ymd }),
]);

async function onLeave(staffId: string, date: string) {
  const s = await adminDb.collection("timeOff").where("staffId", "==", staffId).where("status", "==", "approved").limit(100).get();
  return s.docs.some(d => String(d.data().startDate) <= date && String(d.data().endDate) >= date);
}

export const POST = handle(async (request: Request) => {
  const admin = await requireUser(request, ["admin"]);
  const b = parse(create, await request.json().catch(() => ({})));
  if (b.action === "add") {
    if (b.end <= b.start) return error("INVALID_REQUEST", "The shift must end after it starts");
    if (!b.force && (await onLeave(b.staffId, b.date))) return error("ON_LEAVE", `${b.staffName} has approved time off on that day`, 409);
    const ref = adminDb.collection("schedule").doc();
    const { action: _a, force: _f, ...data } = b;
    await ref.set({ ...data, createdBy: admin.uid, createdAt: now() });
    return Response.json({ data: { id: ref.id } }, { status: 201 });
  }
  // Copy the 7 days starting at `from` onto the next 7, skipping people on approved leave.
  const src = await adminDb.collection("schedule").where("date", ">=", b.from).where("date", "<=", addDays(b.from, 6)).limit(400).get();
  const have = await adminDb.collection("schedule").where("date", ">=", addDays(b.from, 7)).where("date", "<=", addDays(b.from, 13)).limit(400).get();
  const taken = new Set(have.docs.map(d => `${d.data().date}|${d.data().staffId}|${d.data().start}`));
  let copied = 0, skipped = 0;
  const batch = adminDb.batch();
  for (const d of src.docs) {
    const x = d.data(), date = addDays(String(x.date), 7);
    if (taken.has(`${date}|${x.staffId}|${x.start}`)) continue;
    if (await onLeave(String(x.staffId), date)) { skipped++; continue; }
    const { id: _i, createdAt: _c, ...rest } = x as Record<string, unknown>;
    batch.set(adminDb.collection("schedule").doc(), { ...rest, date, createdBy: admin.uid, createdAt: now() }); copied++;
  }
  if (copied) await batch.commit();
  return Response.json({ data: { copied, skipped } });
});

export const DELETE = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return error("INVALID_REQUEST", "Missing id");
  await adminDb.collection("schedule").doc(id).delete();
  return Response.json({ data: { deleted: true } });
});
