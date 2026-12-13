// app/api/v1/waitlist/route.ts
import crypto from "node:crypto";
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { error, handle, parse } from "@/lib/api";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { now } from "@/lib/server-utils";
import { getGeneral } from "@/lib/settings";
import { verifyTurnstile } from "@/lib/turnstile";
import { openNow } from "@/lib/hours";

export const dynamic = "force-dynamic";
const ACTIVE = ["waiting", "notified"];
const join = z.object({ name: z.string().trim().min(2).max(60), phone: z.string().trim().min(7).max(30), partySize: z.number().int().min(1).max(100) });

async function queue() {
  const snap = await adminDb.collection("waitlist").where("status", "in", ACTIVE).limit(200).get();
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as { id: string; createdAt?: { toMillis?: () => number }; status: string })).sort((a, b) => Number(a.createdAt?.toMillis?.() ?? 0) - Number(b.createdAt?.toMillis?.() ?? 0));
}

/** Join the waitlist. The guest gets a private token to check their place. */
export const POST = handle(async (request: Request) => {
  const g = await getGeneral();
  if (!g.features.waitlist) return error("WAITLIST_OFF", "The waitlist is not open right now.", 403);
  if (!openNow(g)) return error("CLOSED", "We're closed right now, so the waitlist is closed too.", 409);
  const ip = clientIp(request);
  if (!(await rateLimit(`wait:${ip}`, 6, 3600_000))) return error("RATE_LIMITED", "Too many requests from this device. Please ask at the counter.", 429);
  const raw = await request.json().catch(() => ({})) as Record<string, unknown>;
  if (process.env.TURNSTILE_SECRET_KEY && !(await verifyTurnstile(typeof raw.turnstileToken === "string" ? raw.turnstileToken : "", ip))) return error("CAPTCHA_FAILED", "Please complete the captcha", 400);
  delete raw.turnstileToken;
  const b = parse(join, raw);
  if (b.partySize > g.maxPartySize) return error("PARTY_TOO_LARGE", `For groups over ${g.maxPartySize}, please talk to the counter.`, 400);
  const q = await queue();
  if (q.some(w => (w as unknown as { phone?: string }).phone === b.phone)) return error("ALREADY_WAITING", "That phone number is already on the list.", 409);
  const token = crypto.randomBytes(16).toString("hex");
  const ref = adminDb.collection("waitlist").doc();
  await ref.set({ ...b, token, status: "waiting", createdAt: now() });
  return Response.json({ data: { id: ref.id, token, position: q.length + 1 } }, { status: 201 });
});

/** With `id` and `token`: your place. Without: how many parties are waiting. */
export const GET = handle(async (request: Request) => {
  const g = await getGeneral();
  const u = new URL(request.url), id = u.searchParams.get("id"), token = u.searchParams.get("token");
  const q = await queue();
  if (!id || !token) return Response.json({ data: { enabled: g.features.waitlist && openNow(g), waiting: q.length } });
  const doc = await adminDb.collection("waitlist").doc(id).get();
  if (!doc.exists || doc.data()?.token !== token) return error("NOT_FOUND", "We couldn't find your place on the list", 404);
  const status = String(doc.data()!.status);
  const idx = q.findIndex(w => w.id === id);
  return Response.json({ data: { status, position: idx >= 0 ? idx + 1 : null, waiting: q.length } });
});

/** Leave the list. */
export const DELETE = handle(async (request: Request) => {
  const u = new URL(request.url), id = u.searchParams.get("id"), token = u.searchParams.get("token");
  if (!id || !token) return error("INVALID_REQUEST", "Missing details");
  const ref = adminDb.collection("waitlist").doc(id), d = await ref.get();
  if (!d.exists || d.data()?.token !== token) return error("NOT_FOUND", "Not found", 404);
  await ref.update({ status: "left", leftAt: now() });
  return Response.json({ data: { left: true } });
});
