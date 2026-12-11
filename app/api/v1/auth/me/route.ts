import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
/** Returns the authenticated Firebase identity and role. */
export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  return Response.json({ data: { uid: user.uid, email: user.email ?? null, displayName: (user as { name?: string }).name ?? null, role: user.role } });
});
