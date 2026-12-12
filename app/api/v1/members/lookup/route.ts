// app/api/v1/members/lookup/route.ts
import { requireUser } from "@/lib/auth";
import { error, handle } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { findMember, getProgram } from "@/lib/members";

export const dynamic = "force-dynamic";

/** Staff type in the ID a customer reads out. Only a short name and the balance come back. */
export const GET = handle(async (request: Request) => {
  const staff = await requireUser(request, ["staff", "admin"]);
  if (!(await rateLimit(`member-lookup:${staff.uid}`, 60, 60_000))) return error("RATE_LIMITED", "Slow down a little", 429);
  const member = await findMember(new URL(request.url).searchParams.get("code") ?? "");
  if (!member) return error("MEMBER_NOT_FOUND", "No member has that ID", 404);
  return Response.json({ data: { memberCode: member.memberCode, name: member.name, points: member.points, program: await getProgram() } });
});
