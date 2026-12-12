// app/api/v1/loyalty/member/route.ts
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { ensureMember } from "@/lib/members";

export const dynamic = "force-dynamic";

/** Makes sure the signed-in customer has a short member ID, and returns it. Safe to call as often as you like. */
export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  const memberCode = await ensureMember(user.uid, { name: (user as { name?: string }).name, email: user.email });
  return Response.json({ data: { memberCode } });
});
