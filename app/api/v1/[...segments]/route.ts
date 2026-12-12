import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, parse } from "@/lib/api";
import { categorySchema, itemSchema, orderSchema, songSettingsSchema } from "@/lib/validation";
import { now } from "@/lib/server-utils";

type Ctx = { params: Promise<{ segments: string[] }> };
type DocRecord = Record<string, unknown> & { id: string };
type DeezerTrack = {
  id: number | string;
  title?: string;
  artist?: { name?: string };
  album?: { cover_medium?: string };
  duration?: number;
  explicit_lyrics?: boolean;
  preview?: string;
};
type DeezerSearchResponse = { data?: DeezerTrack[] };

const ss = async (c: Ctx) => (await c.params).segments;
const out = (data: unknown, status = 200) => Response.json({ data }, { status });
const list = async (name: string, limit = 100): Promise<DocRecord[]> =>
  (await adminDb.collection(name).limit(limit).get()).docs.map((d) => ({ id: d.id, ...d.data() }));

const PUBLIC_SONG = (i: Record<string, unknown>) => ({
  id: i.id,
  title: i.title,
  artist: i.artist,
  status: i.status,
  albumArt: i.albumArt,
  durationMs: i.durationMs ?? 0,
  provider: i.provider ?? "deezer",
  trackId: i.trackId,
  autoQueued: i.autoQueued ?? false,
  createdAt: i.createdAt,
});

export async function GET(request: Request, context: Ctx) {
  const s = await ss(context);
  try {
    if (s[0] === "songs" && s[1] === "search") {
      const q = new URL(request.url).searchParams.get("q")?.trim();
      if (!q) return error("INVALID_REQUEST", "Search query is required");
      const r = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(q)}`, {
        next: { revalidate: 300 },
      });
      const body = (await r.json()) as DeezerSearchResponse;
      return out(
        (body.data ?? []).slice(0, 20).map((t) => ({
          provider: "deezer",
          trackId: t.id,
          title: t.title,
          artist: t.artist?.name,
          albumArt: t.album?.cover_medium,
          durationMs: Number(t.duration ?? 0) * 1000,
          explicit: Boolean(t.explicit_lyrics),
          previewUrl: t.preview,
        }))
      );
    }
    if (s[0] === "menu" && s[1] === "categories") return out(await list("menuCategories"));
    if (s[0] === "admin" && s[1] === "menu" && s[2] === "items") {
      await requireUser(request, ["staff", "admin"]);
      return out(await list("menuItems"));
    }
    if (s[0] === "menu" && s[1] === "items") {
      return out((await list("menuItems")).filter((item) => item.visible !== false));
    }
    if (s[0] === "songs" && s[1] === "queue") {
      return out((await list("songRequests", 100)).filter((i) => i.status !== "rejected").map(PUBLIC_SONG));
    }
    if (s[0] === "admin" && s[1] === "songs" && s[2] === "queue") {
      await requireUser(request, ["staff", "admin"]);
      const settings = (await adminDb.collection("songSettings").doc("default").get()).data() ?? {};
      const auto = settings.moderationMode !== "manual";
      const q = auto ? "autoqueued" : "pending";
      return out({
        moderationMode: auto ? "auto" : "manual",
        items: (await list("songRequests", 200)).filter((i) => i.status === q).map(PUBLIC_SONG),
      });
    }
    if (s[0] === "codes" && s[1] === "lookup") {
      await requireUser(request, ["staff", "admin"]);
      const code = new URL(request.url).searchParams.get("code")?.toUpperCase();
      if (!code) return error("INVALID_REQUEST", "Code is required");
      const q = await adminDb.collection("reservations").where("code", "==", code).limit(1).get();
      return q.empty
        ? error("CODE_NOT_FOUND", "Reservation code was not found", 404)
        : out({ id: q.docs[0].id, ...q.docs[0].data() });
    }
    if (s[0] === "reservations" && s.length === 1) {
      const u = await requireUser(request);
      const q = await adminDb.collection("reservations").where("uid", "==", u.uid).limit(50).get();
      return out(q.docs.map((d) => ({ id: d.id, ...d.data() })));
    }
    if (s[0] === "orders" && s.length === 1) {
      const u = await requireUser(request);
      const q = await adminDb.collection("orders").where("uid", "==", u.uid).limit(50).get();
      return out(q.docs.map((d) => ({ id: d.id, ...d.data() })));
    }
    if (s[0] === "admin" && s[1] === "songs" && s[2] === "settings") {
      await requireUser(request, ["staff", "admin"]);
      const d = await adminDb.collection("songSettings").doc("default").get();
      return out({ id: d.id, ...d.data() });
    }
    if (s[0] === "admin" && s[1] === "menu" && s[2] === "versions") {
      await requireUser(request, ["admin"]);
      return out(await list("menuVersions", 20));
    }
    return error("NOT_FOUND", "Endpoint not found", 404);
  } catch (e) {
    if (e instanceof Response) return e;
    return error("SERVER_ERROR", "Request failed", 500);
  }
}

export async function POST(request: Request, context: Ctx) {
  const s = await ss(context);
  try {
    if (s[0] === "admin" && s[1] === "menu" && s[2] === "categories") {
      const u = await requireUser(request, ["admin"]);
      const b = parse(categorySchema, await request.json());
      const ref = adminDb.collection("menuCategories").doc();
      await ref.set({ ...b, createdAt: now(), updatedAt: now() });
      await adminDb.collection("auditLogs").add({
        action: "menu.category.create",
        actorId: u.uid,
        targetId: ref.id,
        createdAt: now(),
      });
      return out({ id: ref.id, ...b }, 201);
    }
    if (s[0] === "admin" && s[1] === "menu" && s[2] === "items") {
      const u = await requireUser(request, ["admin"]);
      const b = parse(itemSchema, await request.json());
      const ref = adminDb.collection("menuItems").doc();
      await ref.set({ ...b, createdAt: now(), updatedAt: now() });
      await adminDb.collection("auditLogs").add({
        action: "menu.item.create",
        actorId: u.uid,
        targetId: ref.id,
        createdAt: now(),
      });
      return out({ id: ref.id, ...b }, 201);
    }
    if (s[0] === "admin" && s[1] === "menu" && s[2] === "option-groups") {
      await requireUser(request, ["admin"]);
      const b = await request.json();
      const ref = adminDb.collection("optionGroups").doc();
      await ref.set({ ...b, createdAt: now() });
      return out({ id: ref.id, ...b }, 201);
    }
    if (s[0] === "orders") {
      const u = await requireUser(request, ["staff", "admin"]);
      const b = parse(orderSchema, await request.json());
      const subtotal = b.items.reduce((n, i) => n + i.price * i.quantity, 0);
      const totals = { subtotal, total: subtotal };
      const ref = adminDb.collection("orders").doc();
      await ref.set({
        ...b,
        status: "active",
        paymentStatus: "unpaid",
        totals,
        createdBy: u.uid,
        createdAt: now(),
      });
      return out({ id: ref.id, ...b, status: "active", paymentStatus: "unpaid", totals }, 201);
    }
    if (s[0] === "payments" && s[1] === "cash") {
      const u = await requireUser(request, ["staff", "admin"]);
      const b = await request.json();
      const ref = adminDb.collection("orders").doc(b.orderId);
      const snap = await ref.get();
      if (!snap.exists) return error("NOT_FOUND", "Order not found", 404);
      const total = Number(snap.data()?.totals?.total);
      if (Number(b.tendered) < total) return error("INSUFFICIENT_CASH", "Tendered amount is less than total", 409);
      const change = Math.round((Number(b.tendered) - total) * 100) / 100;
      await ref.update({
        status: "completed",
        paymentStatus: "paid",
        paidBy: u.uid,
        paidAt: now(),
        tendered: Number(b.tendered),
        change,
      });
      return out({ orderId: b.orderId, total, tendered: Number(b.tendered), change });
    }
    if (s[0] === "songs" && s[1] === "requests") {
      const u = await requireUser(request);
      const b = await request.json();
      if (!b.trackId || !b.title) return error("INVALID_REQUEST", "trackId and title are required");
      const settings = (await adminDb.collection("songSettings").doc("default").get()).data() ?? {};
      const auto = settings.moderationMode !== "manual";
      const blocked = Array.isArray(settings.blocklist)
        ? settings.blocklist.some((entry: unknown) => String(entry).toLowerCase() === String(b.trackId).toLowerCase())
        : false;
      if (blocked) return error("SONG_BLOCKED", "That track is on the blocklist", 403);
      const perOrder = Number(settings.limits?.maxRequestsPerOrder ?? 5);
      if (b.orderId && b.orderId !== "walkin") {
        const mine = await adminDb
          .collection("songRequests")
          .where("orderId", "==", b.orderId)
          .where("uid", "==", u.uid)
          .limit(perOrder)
          .get();
        if (mine.size >= perOrder) return error("REQUEST_LIMIT", `Up to ${perOrder} requests per order`, 429);
      }
      const tooLong = Number(settings.limits?.maxSongLengthMs ?? 0);
      if (tooLong && Number(b.durationMs ?? 0) > tooLong) return error("SONG_TOO_LONG", "That track is too long", 413);
      const ref = adminDb.collection("songRequests").doc();
      await ref.set({
        ...b,
        uid: u.uid,
        status: auto ? "autoqueued" : "pending",
        autoQueued: auto,
        votes: 0,
        orderId: b.orderId ?? "walkin",
        createdAt: now(),
      });
      return out({ id: ref.id, ...b, status: auto ? "autoqueued" : "pending" }, 201);
    }
    return error("NOT_FOUND", "Endpoint not found", 404);
  } catch (e) {
    if (e instanceof Response) return e;
    return error("SERVER_ERROR", "Request failed", 500);
  }
}

export async function PATCH(request: Request, context: Ctx) {
  const s = await ss(context);
  try {
    const u = await requireUser(request, ["staff", "admin"]);
    const id = s[s.length - 1];
    const b = await request.json();
    if (s[0] === "admin" && s[1] === "songs" && s[2] === "settings") {
      await requireUser(request, ["admin"]);
      const parsed = songSettingsSchema.safeParse(b);
      const value = parsed.success ? parsed.data : b;
      await adminDb.collection("songSettings").doc("default").set(value, { merge: true });
      return out(value);
    }
    if (s[0] === "admin" && s[1] === "songs" && s[2] === "queue") {
      await requireUser(request, ["admin"]);
      await adminDb.collection("songRequests").doc(id).update({ ...b, decidedBy: u.uid, decidedAt: now() });
      return out({ id, ...b });
    }
    if (s[0] === "orders") {
      await adminDb.collection("orders").doc(id).update({ ...b, updatedAt: now() });
      return out({ id, ...b });
    }
    if (s[0] === "songs" && s[1] === "requests") {
      if (!["staff", "admin"].includes(String(u.role))) return error("FORBIDDEN", "Staff only", 403);
      await adminDb.collection("songRequests").doc(id).update({ ...b, decidedBy: u.uid, decidedAt: now() });
      return out({ id, ...b });
    }
    if (s[0] === "admin" && s[1] === "menu" && s[2] === "categories") {
      await requireUser(request, ["admin"]);
      await adminDb.collection("menuCategories").doc(id).update(b);
      return out({ id, ...b });
    }
    if (s[0] === "admin" && s[1] === "menu" && s[2] === "items") {
      await requireUser(request, ["staff", "admin"]);
      await adminDb.collection("menuItems").doc(id).update({ ...b, updatedAt: now() });
      return out({ id, ...b });
    }
    return error("NOT_FOUND", "Endpoint not found", 404);
  } catch (e) {
    if (e instanceof Response) return e;
    return error("SERVER_ERROR", "Request failed", 500);
  }
}

export async function DELETE(request: Request, context: Ctx) {
  const s = await ss(context);
  try {
    const u = await requireUser(request);
    const id = s[s.length - 1];
    if (s[0] === "songs" && s[1] === "requests") {
      const ref = adminDb.collection("songRequests").doc(id);
      const d = await ref.get();
      if (d.data()?.uid !== u.uid && !["staff", "admin"].includes(String(u.role))) {
        return error("FORBIDDEN", "You can only cancel your own request", 403);
      }
      await ref.update({ status: "cancelled", cancelledAt: now() });
      return out({ cancelled: true });
    }
    if (s[0] === "admin" && s[1] === "menu") {
      await requireUser(request, ["admin"]);
      await adminDb.collection(s[2] === "items" ? "menuItems" : "menuCategories").doc(id).delete();
      return out({ deleted: true });
    }
    return error("NOT_FOUND", "Endpoint not found", 404);
  } catch (e) {
    if (e instanceof Response) return e;
    return error("SERVER_ERROR", "Request failed", 500);
  }
}