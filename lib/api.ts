import { z } from "zod";

export const error = (code: string, message: string, status = 400) => Response.json({ error: { code, message } }, { status });

/** Client helper: calls /api/v1 and unwraps `{ data }`, throwing the server's message on failure. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1${path}`, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message ?? "Request failed");
  return body.data;
}

export const parse = <T>(schema: z.ZodType<T>, value: unknown) => {
  const result = schema.safeParse(value);
  if (!result.success) throw error("INVALID_REQUEST", result.error.issues[0]?.message ?? "Invalid request");
  return result.data;
};

type Handler<A extends unknown[]> = (...args: A) => Promise<Response> | Response;

/**
 * Wraps a route handler so that a thrown `Response` (from requireUser / parse) is returned
 * instead of crashing into a 500, and unexpected errors become a clean JSON 500.
 */
export function handle<A extends unknown[]>(fn: Handler<A>) {
  return async (...args: A): Promise<Response> => {
    try { return await fn(...args); }
    catch (e) {
      if (e instanceof Response) return e;
      console.error("API error", e);
      return error("SERVER_ERROR", "Something went wrong. Please try again.", 500);
    }
  };
}

/** Firestore Timestamps / Dates → ISO strings so JSON is predictable. */
export function plain<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  const v = value as unknown as { toDate?: () => Date };
  if (typeof v.toDate === "function") return v.toDate().toISOString() as unknown as T;
  if (value instanceof Date) return value.toISOString() as unknown as T;
  if (Array.isArray(value)) return value.map(plain) as unknown as T;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, x]) => [k, plain(x)])) as T;
}
