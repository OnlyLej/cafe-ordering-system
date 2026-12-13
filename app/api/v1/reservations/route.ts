// app/api/v1/reservations/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { error, handle, plain } from "@/lib/api";
import { optionalUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { reservationSchema } from "@/lib/validation";
import { now, CODE_CHARS } from "@/lib/server-utils";
import { slotInstant, todayManila } from "@/lib/time";
import { dayOffFor, hoursFor, slotsFor } from "@/lib/hours";
import { getGeneral } from "@/lib/settings";
import crypto from "node:crypto";

const makeCode = () => Array.from({ length: 6 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join("");
const ACTIVE = ["pending", "confirmed", "arrived"];
const ip = (r: Request) => r.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "guest";

async function verifyTurnstile(token: string, remoteIp: string | null) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !token) return false;
  const form = new URLSearchParams({ secret, response: token });
  if (remoteIp) form.set("remoteip", remoteIp);
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form, cache: "no-store" });
  const result = await response.json() as { success?: boolean };
  return response.ok && result.success === true;
}

/** Creates a guest or Google-linked reservation. Capacity is enforced in a Firestore transaction so a double click cannot overbook. */
export const POST = handle(async (request: Request) => {
  if (!(await rateLimit(`res:${ip(request)}`, 8, 3600000))) return error("RATE_LIMITED", "Too many reservations from this device. Try again later.", 429);
  let raw: Record<string, unknown>;
  try { raw = await request.json(); } catch { return error("INVALID_REQUEST", "Invalid reservation fields"); }
  if (process.env.TURNSTILE_SECRET_KEY) {
    const token = typeof raw.turnstileToken === "string" ? raw.turnstileToken : "";
    if (!(await verifyTurnstile(token, ip(request)))) return error("CAPTCHA_FAILED", "Please complete the captcha", 400);
  }
  delete raw.turnstileToken;
  const general = await getGeneral();
  if (!general.reservationsOpen) return error("RESERVATIONS_CLOSED", "Online reservations are paused right now. Please visit or call us.", 409);
  const parsed = reservationSchema.safeParse(raw);
  if (!parsed.success) return error("INVALID_REQUEST", parsed.error.issues[0]?.message ?? "Invalid reservation fields");
  const body = parsed.data;
  if (body.partySize > general.maxPartySize) return error("PARTY_TOO_LARGE", `We take online bookings for up to ${general.maxPartySize} guests. Please call us for bigger groups.`, 400);
  if (body.date < todayManila()) return error("PAST_SLOT", "That date has already passed", 400);
  const lastDay = new Date(slotInstant(todayManila(), "00:00").getTime() + general.maxAdvanceDays * 86_400_000).toISOString();
  if (slotInstant(body.date, "00:00").toISOString() > lastDay) return error("TOO_FAR", `You can book up to ${general.maxAdvanceDays} days ahead`, 400);
  const off = dayOffFor(general, body.date);
  if (off) return error("DAY_OFF", off.reason ? `We are closed that day (${off.reason}). Please pick another date.` : "We are closed that day. Please pick another date.", 409);
  if (!hoursFor(general, body.date)) return error("CLOSED", "We are closed on that day of the week. Please pick another date.", 409);
  if (!slotsFor(general, body.date).includes(body.time)) return error("OUTSIDE_HOURS", "That time is outside our opening hours", 400);
  const slot = slotInstant(body.date, body.time);
  if (Number.isNaN(slot.getTime()) || slot.getTime() - general.minLeadMinutes * 60_000 <= Date.now()) return error("PAST_SLOT", `Pick a time at least ${general.minLeadMinutes} minutes from now`, 400);

  // Snapshot item names/prices server-side so the counter always sees real menu data.
  const preOrderItems: { itemId: string; name: string; quantity: number; options: string[] }[] = [];
  for (const line of general.preOrders ? body.preOrderItems ?? [] : []) {
    const snap = await adminDb.collection("menuItems").doc(line.itemId).get();
    if (!snap.exists || snap.data()?.visible === false || snap.data()?.available === false) return error("ITEM_UNAVAILABLE", "An item in your pre-order is no longer available", 409);
    preOrderItems.push({ itemId: line.itemId, name: String(snap.data()?.name ?? "Item"), quantity: line.quantity, options: line.options });
  }

  // Capacity per time slot: the floor plan's seats when the owner chose that, otherwise the fixed number.
  let capacity = general.seatsPerSlot;
  if (general.seatsFromTables) {
    const t = await adminDb.collection("tables").limit(200).get();
    const seats = t.docs.reduce((n, d) => (d.data().active === false ? n : n + Number(d.data().seats ?? 0)), 0);
    if (seats > 0) capacity = seats;
  }
  const user = await optionalUser(request);
  const guestToken = crypto.randomBytes(18).toString("hex");
  try {
    const created = await adminDb.runTransaction(async tx => {
      const sameSlot = await tx.get(adminDb.collection("reservations").where("date", "==", body.date).where("time", "==", body.time));
      const seats = sameSlot.docs.reduce((sum, doc) => ACTIVE.includes(String(doc.data().status)) ? sum + Number(doc.data().partySize ?? 0) : sum, 0);
      if (seats + body.partySize > capacity) throw new Error("SLOT_FULL");
      const code = makeCode();
      const ref = adminDb.collection("reservations").doc();
      tx.set(ref, { ...body, preOrderItems, status: "pending", guestToken, uid: user?.uid ?? null, code, codeUsedAt: null, createdAt: now() });
      return { id: ref.id, code, guestToken };
    });
    return Response.json({ data: { ...created, linkedUid: user?.uid ?? null } }, { status: 201 });
  } catch (caught) {
    if (caught instanceof Error && caught.message === "SLOT_FULL") return error("SLOT_FULL", "That time is full. Please pick another slot.", 409);
    throw caught;
  }
});

/**
 * Signed-in customers get their own reservations. Guests may fetch one reservation
 * with the private token plus phone number they used when booking.
 */
export const GET = handle(async (request: Request) => {
  const user = await optionalUser(request);
  if (user) {
    const q = await adminDb.collection("reservations").where("uid", "==", user.uid).limit(50).get();
    const rows = q.docs.map(d => plain({ id: d.id, ...d.data() }) as Record<string, unknown>);
    rows.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
    return Response.json({ data: rows.map(({ guestToken: _g, ...rest }) => rest) });
  }
  if (!(await rateLimit(`lookup:${ip(request)}`, 15, 3600000))) return error("RATE_LIMITED", "Too many lookups", 429);
  const params = new URL(request.url).searchParams;
  const token = params.get("guestToken");
  const phone = params.get("phone");
  if (!token || !phone) return error("UNAUTHORIZED", "Please sign in to see your reservations", 401);
  const query = await adminDb.collection("reservations").where("guestToken", "==", token).where("phone", "==", phone).limit(1).get();
  if (query.empty) return error("NOT_FOUND", "Reservation not found", 404);
  return Response.json({ data: plain({ id: query.docs[0].id, ...query.docs[0].data() }) });
});
