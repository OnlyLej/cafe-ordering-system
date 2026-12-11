// app/api/v1/menu/images/[id]/route.ts
import { adminDb } from "@/lib/firebase-admin";

type Ctx = { params: Promise<{ id: string }> };

/** Public menu photo. The id never changes its image, so browsers and the CDN can keep it for a year. */
export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params;
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return new Response("Not found", { status: 404 });
  const snap = await adminDb.collection("menuImages").doc(id).get();
  const data = snap.data();
  if (!data?.data) return new Response("Not found", { status: 404 });
  const bytes = Buffer.from(data.data as Uint8Array);
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": String(data.type), "Content-Length": String(bytes.length), "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}
