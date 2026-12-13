// app/api/v1/admin/shifts/route.ts
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse, plain } from "@/lib/api";
import { now } from "@/lib/server-utils";
import { staffName } from "@/lib/staff";
import { addDrawerEntry, openShiftFor, shiftTotals } from "@/lib/drawer";

export const dynamic = "force-dynamic";
const round2 = (n: number) => Math.round(n * 100) / 100;

type ShiftView = { id: string; status?: string; clockIn?: string; totals: Awaited<ReturnType<typeof shiftTotals>>; expected: number } & Record<string, unknown>;
async function view(id: string, d: Record<string, unknown>): Promise<ShiftView> {
  const t = await shiftTotals(id);
  const opening = Number(d.openingFloat ?? 0);
  return { ...(plain(d) as Record<string, unknown>), id, totals: t, expected: round2(opening + t.net) };
}

/** My current shift and recent ones. The owner also sees everybody's. `onDuty` lists who is clocked in (for assigning a barista). */
export const GET = handle(async (request: Request) => {
  const user = await requireUser(request, ["staff", "admin"]);
  const [openSnap, mineSnap, allSnap] = await Promise.all([
    adminDb.collection("shifts").where("status", "==", "open").limit(50).get(),
    adminDb.collection("shifts").where("staffId", "==", user.uid).limit(60).get(),
    user.role === "admin" ? adminDb.collection("shifts").orderBy("clockIn", "desc").limit(40).get() : Promise.resolve(null),
  ]);
  const byTime = (a: ShiftView, b: ShiftView) => String(b.clockIn ?? "").localeCompare(String(a.clockIn ?? ""));
  const mine = await Promise.all(mineSnap.docs.map(d => view(d.id, d.data())));
  mine.sort(byTime);
  const current = mine.find(m => m.status === "open") ?? null;
  const all = allSnap ? await Promise.all(allSnap.docs.map(d => view(d.id, d.data()))) : undefined;
  const entries = current ? (await adminDb.collection("drawerEntries").where("shiftId", "==", current.id).limit(200).get()).docs.map(d => plain({ id: d.id, ...d.data() })).sort((a, b) => String((b as { createdAt?: string }).createdAt).localeCompare(String((a as { createdAt?: string }).createdAt))) : [];
  return Response.json({ data: { current, recent: mine.filter(m => m.status !== "open").slice(0, 10), entries, all, onDuty: openSnap.docs.map(d => ({ staffId: d.data().staffId, staffName: d.data().staffName })) } });
});

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("clockIn"), openingFloat: z.number().min(0).max(1_000_000) }),
  z.object({ action: z.literal("clockOut"), closingCount: z.number().min(0).max(10_000_000), note: z.string().trim().max(200).optional() }),
  z.object({ action: z.literal("move"), type: z.enum(["paid_in", "paid_out"]), amount: z.number().positive().max(1_000_000), reason: z.string().trim().min(2).max(120) }),
]);

export const POST = handle(async (request: Request) => {
  const user = await requireUser(request, ["staff", "admin"]);
  const b = parse(body, await request.json().catch(() => ({})));
  const name = staffName(user);
  const open = await openShiftFor(user.uid);

  if (b.action === "clockIn") {
    if (open) return error("ALREADY_CLOCKED_IN", "You are already clocked in", 409);
    const ref = adminDb.collection("shifts").doc();
    await ref.set({ staffId: user.uid, staffName: name, status: "open", openingFloat: round2(b.openingFloat), clockIn: now(), clockInMs: Date.now() });
    return Response.json({ data: { id: ref.id } }, { status: 201 });
  }
  if (!open) return error("NO_SHIFT", "Clock in first", 409);
  if (b.action === "move") {
    await addDrawerEntry({ staffId: user.uid, staffName: name, type: b.type, amount: b.amount, reason: b.reason });
    return Response.json({ data: { ok: true } });
  }
  const t = await shiftTotals(open.id);
  const expected = round2(Number(open.openingFloat ?? 0) + t.net);
  const counted = round2(b.closingCount);
  await adminDb.collection("shifts").doc(open.id).update({ status: "closed", clockOut: now(), clockOutMs: Date.now(), closingCount: counted, expected, variance: round2(counted - expected), note: b.note ?? null, totals: t });
  return Response.json({ data: { expected, counted, variance: round2(counted - expected) } });
});
