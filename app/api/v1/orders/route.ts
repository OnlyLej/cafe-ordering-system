import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error } from "@/lib/api";
import { z } from "zod";

const body = z.object({ source: z.enum(["reservation", "walkin"]), reservationId: z.string().optional(), uid: z.string().optional(), items: z.array(z.object({ name: z.string(), price: z.number(), quantity: z.number().int().positive(), options: z.array(z.string()).optional() })).min(1) });

export async function GET(request: Request) {
  const user = await requireUser(request);
  try {
    const snapshot = await adminDb.collection("orders").where("uid", "==", user.uid).limit(50).get();
    const orders = snapshot.docs.map(document => {
      const data = document.data();
      return { id: document.id, ...data, createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? data.createdAt ?? null };
    }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return Response.json({ data: orders });
  } catch {
    return error("SERVER_ERROR", "Could not load order history", 500);
  }
}

/** Creates a staff-priced order. Totals are tax-free. */
export async function POST(request: Request) {
  const staff = await requireUser(request, ["staff", "admin"]);
  let x;
  try { x = body.parse(await request.json()); } catch { return error("INVALID_REQUEST", "Invalid order"); }
  try {
    const subtotal = x.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const totals = { subtotal, tax: 0, total: subtotal };
    const ref = await adminDb.collection("orders").add({ ...x, status: "active", paymentStatus: "unpaid", totals, createdBy: staff.uid, createdAt: new Date() });
    return Response.json({ data: { id: ref.id, ...x, totals } }, { status: 201 });
  } catch {
    return error("SERVER_ERROR", "Could not create order", 500);
  }
}