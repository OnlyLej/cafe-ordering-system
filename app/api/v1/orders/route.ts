// app/api/v1/orders/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle, plain } from "@/lib/api";
import { FINISHED_STATUSES, normalizeStatus } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** The signed-in customer's order history. Orders the customer removed from their history are left out. */
export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  const snapshot = await adminDb.collection("orders").where("uid", "==", user.uid).limit(100).get();
  const orders = snapshot.docs.map(d => plain({ id: d.id, ...d.data() }) as Record<string, unknown>)
    .filter(o => o.hiddenByCustomer !== true)
    .map(o => ({ ...o, status: normalizeStatus(String(o.status ?? "")) }) as Record<string, unknown>)
    .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))
    .slice(0, 50);
  return Response.json({ data: orders });
});

/** Clears every finished order from the customer's history. The cafe keeps its sales records. */
export const DELETE = handle(async (request: Request) => {
  const user = await requireUser(request);
  const snapshot = await adminDb.collection("orders").where("uid", "==", user.uid).limit(300).get();
  const done = snapshot.docs.filter(d => (FINISHED_STATUSES as readonly string[]).includes(normalizeStatus(String(d.data().status))) && d.data().hiddenByCustomer !== true);
  for (let i = 0; i < done.length; i += 400) {
    const batch = adminDb.batch();
    for (const d of done.slice(i, i + 400)) batch.update(d.ref, { hiddenByCustomer: true });
    await batch.commit();
  }
  return Response.json({ data: { removed: done.length } });
});
