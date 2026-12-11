import { getAuth } from "firebase-admin/auth";
import { error } from "./api";
import "./firebase-admin";

/** Reads the role claim from a verified ID token. Custom claims are merged at the root of the decoded token. */
function roleOf(token: unknown): string {
  const record = token as Record<string, unknown>;
  const claims = (record.custom_claims ?? {}) as Record<string, unknown>;
  const value = record.role ?? claims.role;
  return value ? String(value) : "customer";
}

export async function requireUser(request: Request, roles?: string[]) {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) throw error("UNAUTHORIZED", "Please sign in first", 401);
  let token;
  try { token = await getAuth().verifyIdToken(header.slice(7)); }
  catch { throw error("UNAUTHORIZED", "Your session expired. Please sign in again.", 401); }
  const role = roleOf(token);
  if (roles && !roles.includes(role)) throw error("FORBIDDEN", "You do not have access to this", 403);
  return { ...token, role };
}

export async function optionalUser(request: Request) {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  try { const token = await getAuth().verifyIdToken(header.slice(7)); return { ...token, role: roleOf(token) }; } catch { return null; }
}

export const isStaff = (role: string) => role === "staff" || role === "admin";
