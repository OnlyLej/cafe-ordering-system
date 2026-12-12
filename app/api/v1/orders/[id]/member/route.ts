// app/api/v1/orders/[id]/member/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse } from "@/lib/api";
import { memberLinkSchema } from "@/lib/validation";
import { findMember, getProgram } from "@/lib/members";
import { now } from "@/lib/server-utils";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Links a loyalty member to an unpaid order, or removes the link (memberCode: null), so points go to the right person.
 * An order that came from a signed-in reservation already has an owner and can't be changed.
 */
export const POST = handle(async (request: Request, { params }: Ctx) => {
  const staff = await requireUser(request, ["staff", "admin"]);
  const { id } = await params;
  const { memberCode } = parse(memberLinkSchema, await request.json().catch(() => ({})));
  const member = memberCode ? await findMember(memberCode) : null;
  if (memberCode && !member) return error("MEMBER_NOT_FOUND", "No member has that ID", 404);

  const ref = adminDb.collection("orders").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return error("NOT_FOUND", "Order not found", 404);
  const order = snap.data()!;
  if (order.paymentStatus === "paid") return error("ALREADY_PAID", "This order is already paid", 409);
  if (order.status === "cancelled") return error("ORDER_CANCELLED", "This order was cancelled", 409);
  if (order.uid && order.linkedBy !== "member-code") return error("ALREADY_LINKED", "This order already belongs to a signed-in customer", 409);

  await ref.update(member ? { uid: member.uid, memberCode: member.memberCode, linkedBy: "member-code", linkedAt: now() } : { uid: null, memberCode: null, linkedBy: null });
  await adminDb.collection("auditLogs").add({ action: member ? "order.member-linked" : "order.member-unlinked", actorId: staff.uid, targetId: id, createdAt: now() });
  return Response.json({ data: member ? { memberCode: member.memberCode, name: member.name, points: member.points, program: await getProgram() } : { memberCode: null } });
});
