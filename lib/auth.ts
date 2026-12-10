import { getAuth } from "firebase-admin/auth";
import { error } from "./api";

/** Reads the role claim from a verified ID token. Custom claims live under `custom_claims`; a root-level `role` (legacy decode) is a fallback. */
function roleOf(token: unknown): string {
  const record = token as Record<string, unknown>;
  const claims = (record.custom_claims ?? {}) as Record<string, unknown>;
  const value = claims.role ?? record.role;
  return value ? String(value) : "customer";
}

export async function requireUser(request: Request, roles?: string[]) { const header = request.headers.get("authorization"); if (!header?.startsWith("Bearer ")) throw error("UNAUTHORIZED", "Sign in required", 401); try { const token = await getAuth().verifyIdToken(header.slice(7)); const role = roleOf(token); if (roles && !roles.includes(role)) throw error("FORBIDDEN", "Insufficient role", 403); return { ...token, role }; } catch (e) { if (e instanceof Response) throw e; throw error("UNAUTHORIZED", "Invalid Firebase token", 401); } }
export async function optionalUser(request: Request) { const header = request.headers.get("authorization"); if (!header?.startsWith("Bearer ")) return null; try { const token = await getAuth().verifyIdToken(header.slice(7)); return { ...token, role: roleOf(token) }; } catch { return null; } }