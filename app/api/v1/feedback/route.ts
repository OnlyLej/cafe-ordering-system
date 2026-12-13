// app/api/v1/feedback/route.ts
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { error, handle, parse } from "@/lib/api";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { now } from "@/lib/server-utils";
import { getGeneral } from "@/lib/settings";

export const dynamic = "force-dynamic";
const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8}$/);

async function byCode(c: string) {
  const q = await adminDb.collection("orders").where("feedbackCode", "==", c).limit(1).get();
  return q.empty ? null : q.docs[0];
}

/** What the rating page needs: the items on the order, and whether it was already rated. The code is the secret. */
export const GET = handle(async (request: Request) => {
  const g = await getGeneral();
  if (!g.features.feedback) return error("FEEDBACK_OFF", "Feedback is switched off right now.", 403);
  const c = code.safeParse(new URL(request.url).searchParams.get("c") ?? "");
  if (!c.success) return error("NOT_FOUND", "We couldn't find that order", 404);
  if (!(await rateLimit(`fb-get:${clientIp(request)}`, 30, 60_000))) return error("RATE_LIMITED", "Please slow down", 429);
  const doc = await byCode(c.data);
  if (!doc) return error("NOT_FOUND", "We couldn't find that order", 404);
  const o = doc.data();
  return Response.json({ data: { items: ((o.items ?? []) as { name: string; quantity: number }[]).map(i => `${i.quantity} × ${i.name}`), rated: o.rated === true } });
});

const body = z.object({ code, rating: z.number().int().min(1).max(5), comment: z.string().trim().max(300).optional() });

/** One rating per order. */
export const POST = handle(async (request: Request) => {
  const g = await getGeneral();
  if (!g.features.feedback) return error("FEEDBACK_OFF", "Feedback is switched off right now.", 403);
  if (!(await rateLimit(`fb:${clientIp(request)}`, 10, 3600_000))) return error("RATE_LIMITED", "Too many ratings from this device", 429);
  const b = parse(body, await request.json().catch(() => ({})));
  const doc = await byCode(b.code);
  if (!doc) return error("NOT_FOUND", "We couldn't find that order", 404);
  const o = doc.data();
  if (o.paymentStatus !== "paid") return error("NOT_PAID", "You can rate an order once it is paid", 409);
  if (o.rated === true) return error("ALREADY_RATED", "Thank you, this order was already rated.", 409);
  try {
    await adminDb.runTransaction(async tx => {
      const fresh = await tx.get(doc.ref);
      if (fresh.data()?.rated === true) throw new Error("ALREADY_RATED");
      tx.set(adminDb.collection("feedback").doc(doc.id), { orderId: doc.id, rating: b.rating, comment: b.comment ?? "", cashierName: o.paidByName ?? o.cashierName ?? null, baristaName: o.baristaName ?? null, items: ((o.items ?? []) as { name: string }[]).map(i => i.name).slice(0, 8), createdAt: now() });
      tx.update(doc.ref, { rated: true });
    });
  } catch (e) {
    if (e instanceof Error && e.message === "ALREADY_RATED") return error("ALREADY_RATED", "Thank you, this order was already rated.", 409);
    throw e;
  }
  return Response.json({ data: { thanks: true } }, { status: 201 });
});
