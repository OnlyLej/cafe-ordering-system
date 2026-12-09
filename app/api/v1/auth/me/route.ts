import { requireUser } from "@/lib/auth";
/** Returns the authenticated Firebase identity and role. */
export async function GET(request: Request) { const user = await requireUser(request); return Response.json({ data: { uid: user.uid, email: user.email ?? null, displayName: user.name ?? null, role: user.role } }); }
