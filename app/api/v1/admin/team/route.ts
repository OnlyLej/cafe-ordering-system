// app/api/v1/admin/team/route.ts
import { getAuth } from "firebase-admin/auth";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse } from "@/lib/api";
import { teamSchema } from "@/lib/validation";
import { now } from "@/lib/server-utils";

export const dynamic = "force-dynamic";

/** Everyone who currently has the staff or owner role. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  const team: { uid: string; email: string; name: string; role: string }[] = [];
  let token: string | undefined;
  do {
    const page = await getAuth().listUsers(1000, token);
    for (const u of page.users) {
      const role = String((u.customClaims as Record<string, unknown> | undefined)?.role ?? "");
      if (role === "staff" || role === "admin") team.push({ uid: u.uid, email: u.email ?? "", name: u.displayName ?? "", role });
    }
    token = page.pageToken;
  } while (token);
  return Response.json({ data: team.sort((a, b) => (a.role === b.role ? a.email.localeCompare(b.email) : a.role === "admin" ? -1 : 1)) });
});

/**
 * Gives someone the staff role, or takes it away (role: "customer"). The person must have signed in once so their account exists,
 * and they need to sign out and in again before the change shows up. Owners can't be changed here.
 */
export const POST = handle(async (request: Request) => {
  const admin = await requireUser(request, ["admin"]);
  const { email, role } = parse(teamSchema, await request.json().catch(() => ({})));
  let target;
  try { target = await getAuth().getUserByEmail(email); }
  catch { return error("USER_NOT_FOUND", "That person hasn't signed in yet. Ask them to sign in with Google once, then try again.", 404); }
  const current = String((target.customClaims as Record<string, unknown> | undefined)?.role ?? "customer");
  if (current === "admin") return error("OWNER_ACCOUNT", "Owner accounts can't be changed here.", 409);
  const claims = { ...(target.customClaims ?? {}) } as Record<string, unknown>;
  if (role === "staff") claims.role = "staff"; else delete claims.role;
  await getAuth().setCustomUserClaims(target.uid, claims);
  await getAuth().revokeRefreshTokens(target.uid);
  await adminDb.collection("auditLogs").add({ action: role === "staff" ? "team.add-staff" : "team.remove-staff", actorId: admin.uid, targetId: target.uid, createdAt: now() });
  return Response.json({ data: { uid: target.uid, email, role } });
});
