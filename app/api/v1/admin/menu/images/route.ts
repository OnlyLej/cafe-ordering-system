// app/api/v1/admin/menu/images/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { now } from "@/lib/server-utils";
import { sniffImage } from "@/lib/image";

const MAX_BYTES = 400_000;

/**
 * Stores a menu photo. The admin page shrinks it first, so it is small. The server still checks that the bytes
 * really are a JPEG, PNG or WebP and rejects anything else (SVG is refused on purpose).
 */
export const POST = handle(async (request: Request) => {
  const user = await requireUser(request, ["admin"]);
  if (!(await rateLimit(`img:${user.uid}`, 30, 60_000))) return error("RATE_LIMITED", "Slow down a little", 429);
  const { dataUrl } = (await request.json().catch(() => ({}))) as { dataUrl?: string };
  const m = typeof dataUrl === "string" ? dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/) : null;
  if (!m) return error("INVALID_IMAGE", "Upload a JPEG, PNG or WebP image");
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > MAX_BYTES) return error("IMAGE_TOO_LARGE", "That image is too large", 413);
  const type = sniffImage(bytes);
  if (!type || type !== m[1]) return error("INVALID_IMAGE", "That file isn't a valid image");
  const ref = adminDb.collection("menuImages").doc();
  await ref.set({ type, data: bytes, size: bytes.length, createdBy: user.uid, createdAt: now() });
  return Response.json({ data: { url: `/api/v1/menu/images/${ref.id}` } }, { status: 201 });
});
