// app/api/v1/admin/tables/[id]/route.ts
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse } from "@/lib/api";
import { now } from "@/lib/server-utils";

type Ctx = { params: Promise<{ id: string }> };
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("seat"), reservationId: z.string().optional(), waitlistId: z.string().optional(), name: z.string().trim().max(60).optional(), partySize: z.number().int().min(1).max(100).optional() }),
  z.object({ action: z.literal("free") }),
]);

/** Seat a reservation, a waitlist party or a walk-in at a table, or free the table again. */
export const POST = handle(async (request: Request, { params }: Ctx) => {
  const staff = await requireUser(request, ["staff", "admin"]);
  const { id } = await params;
  const b = parse(body, await request.json().catch(() => ({})));
  const ref = adminDb.collection("tables").doc(id);
  try {
    await adminDb.runTransaction(async tx => {
      const t = await tx.get(ref);
      if (!t.exists) throw new Error("NOT_FOUND");
      if (b.action === "free") { tx.update(ref, { status: "free", partyName: FieldValue.delete(), partySize: FieldValue.delete(), reservationId: FieldValue.delete(), waitlistId: FieldValue.delete(), seatedAt: FieldValue.delete() }); return; }
      if (t.data()!.status === "occupied") throw new Error("OCCUPIED");
      if (t.data()!.active === false) throw new Error("INACTIVE");
      let name = b.name || "Walk-in", size = b.partySize ?? 1;
      if (b.reservationId) {
        const rr = adminDb.collection("reservations").doc(b.reservationId), r = await tx.get(rr);
        if (!r.exists) throw new Error("RES_NOT_FOUND");
        name = String(r.data()!.name); size = Number(r.data()!.partySize);
        tx.update(rr, { status: "arrived", arrivedAt: now(), tableId: id });
      } else if (b.waitlistId) {
        const wr = adminDb.collection("waitlist").doc(b.waitlistId), w = await tx.get(wr);
        if (!w.exists) throw new Error("WAIT_NOT_FOUND");
        name = String(w.data()!.name); size = Number(w.data()!.partySize);
        tx.update(wr, { status: "seated", seatedAt: now(), tableId: id });
      }
      tx.update(ref, { status: "occupied", partyName: name, partySize: size, seatedAt: Date.now(), seatedBy: staff.uid, ...(b.reservationId ? { reservationId: b.reservationId } : {}), ...(b.waitlistId ? { waitlistId: b.waitlistId } : {}) });
    });
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (m === "NOT_FOUND") return error("NOT_FOUND", "Table not found", 404);
    if (m === "OCCUPIED") return error("TABLE_OCCUPIED", "That table is already taken", 409);
    if (m === "INACTIVE") return error("TABLE_INACTIVE", "That table is switched off", 409);
    if (m === "RES_NOT_FOUND" || m === "WAIT_NOT_FOUND") return error("NOT_FOUND", "That booking no longer exists", 404);
    throw e;
  }
  return Response.json({ data: { ok: true } });
});
