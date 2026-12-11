import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, plain } from "@/lib/api";

/** Staff look up a reservation by the 6-character code a guest reads out. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  const code = new URL(request.url).searchParams.get("code")?.trim().toUpperCase();
  if (!code) return error("INVALID_REQUEST", "Code is required");
  const q = await adminDb.collection("reservations").where("code", "==", code).limit(1).get();
  if (q.empty) return error("CODE_NOT_FOUND", "No reservation has that code", 404);
  const { guestToken: _g, ...data } = q.docs[0].data();
  return Response.json({ data: plain({ id: q.docs[0].id, ...data }) });
});
