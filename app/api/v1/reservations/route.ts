import { adminDb } from "@/lib/firebase-admin";
import { error } from "@/lib/api";
import { optionalUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { reservationSchema, preOrderLineSchema } from "@/lib/validation";
import { now } from "@/lib/server-utils";
import crypto from "node:crypto";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makeCode = () => Array.from({ length: 6 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join("");
const SEATS_PER_SLOT = 50;
const ACTIVE = ["pending", "confirmed", "arrived"];

/** Reserves at least MIN_LEAD_MINUTES ahead so the kitchen can prep. */
const MIN_LEAD_MINUTES = 30;

async function verifyTurnstile(token: string, remoteIp: string | null) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !token) return false;
  const form = new URLSearchParams({ secret, response: token });
  if (remoteIp) form.set("remoteip", remoteIp);
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form, cache: "no-store" });
  const result = await response.json() as { success?: boolean };
  return response.ok && result.success === true;
}

/** True when the slot is in the past or too soon to staff. */
function isPastSlot(date: string, time: string): boolean {
  const slot = new Date(`${date}T${time}:00`);
  if (Number.isNaN(slot.getTime())) return true;
  return slot.getTime() - MIN_LEAD_MINUTES * 60_000 <= Date.now();
}

/** Creates a guest or Google-linked reservation. Capacity is enforced in a Firestore transaction so a double click cannot overbook. */
export async function POST(request: Request) {
  if (!rateLimit(request.headers.get("x-forwarded-for") ?? "guest", 5, 3600000)) return error("RATE_LIMITED", "Too many reservations", 429);
  let raw: Record<string, unknown>;
  try { raw = await request.json(); } catch { return error("INVALID_REQUEST", "Invalid reservation fields"); }
  if (process.env.TURNSTILE_SECRET_KEY) {
    const token = typeof raw.turnstileToken === "string" ? raw.turnstileToken : "";
    if (!(await verifyTurnstile(token, request.headers.get("x-forwarded-for")))) return error("CAPTCHA_FAILED", "Please complete the captcha", 400);
  }
  delete raw.turnstileToken;
  let body;
  try { body = reservationSchema.parse(raw); } catch { return error("INVALID_REQUEST", "Invalid reservation fields"); }
  if (isPastSlot(body.date, body.time)) return error("PAST_SLOT", "Pick a future date and time", 400);
  const user = await optionalUser(request);
  const guestToken = crypto.randomBytes(18).toString("hex");
  try {
    const created = await adminDb.runTransaction(async tx => {
      const sameSlot = await tx.get(adminDb.collection("reservations").where("date", "==", body.date).where("time", "==", body.time));
      const seats = sameSlot.docs.reduce((sum, doc) => ACTIVE.includes(String(doc.data().status)) ? sum + Number(doc.data().partySize ?? 0) : sum, 0);
      if (seats + body.partySize > SEATS_PER_SLOT) throw new Error("SLOT_FULL");
      const code = makeCode();
      const ref = adminDb.collection("reservations").doc();
      tx.set(ref, { ...body, status: "pending", guestToken, uid: user?.uid ?? null, code, codeUsedAt: null, createdAt: now() });
      return { id: ref.id, code, guestToken };
    });
    return Response.json({ data: { ...created, linkedUid: user?.uid ?? null } }, { status: 201 });
  } catch (caught) {
    if (caught instanceof Error && caught.message === "SLOT_FULL") return error("SLOT_FULL", "That slot is full", 409);
    return error("SERVER_ERROR", "Could not create reservation", 500);
  }
}

/** Lets a guest retrieve their reservation using the private token and phone number. */
export async function GET(request: Request) {
  if (!rateLimit(request.headers.get("x-forwarded-for") ?? "guest-lookup", 10, 3600000)) return error("RATE_LIMITED", "Too many lookups", 429);
  const params = new URL(request.url).searchParams;
  const token = params.get("guestToken");
  const phone = params.get("phone");
  if (!token || !phone) return error("INVALID_REQUEST", "guestToken and phone are required");
  const query = await adminDb.collection("reservations").where("guestToken", "==", token).where("phone", "==", phone).limit(1).get();
  if (query.empty) return error("NOT_FOUND", "Reservation not found", 404);
  return Response.json({ data: { id: query.docs[0].id, ...query.docs[0].data() } });
}
