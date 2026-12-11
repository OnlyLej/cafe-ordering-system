// lib/rate-limit.ts
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const buckets = new Map<string, { count: number; reset: number }>();

/** Per-instance fallback, used when Upstash is not configured. Fine for one server, weak on serverless. */
function memoryLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  const old = buckets.get(key);
  if (!old || old.reset < now) { buckets.set(key, { count: 1, reset: now + windowMs }); return true; }
  if (old.count >= max) return false;
  old.count++;
  return true;
}

let redis: Redis | null | undefined;
const limiters = new Map<string, Ratelimit>();

function getRedis() {
  if (redis !== undefined) return redis;
  const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  redis = url && token ? new Redis({ url, token }) : null;
  return redis;
}

/**
 * Returns true when the request is allowed. Uses Upstash Redis when configured, so limits hold across
 * serverless instances, and falls back to in-memory counting if Redis is missing or unreachable.
 */
export async function rateLimit(key: string, max = 30, windowMs = 60_000): Promise<boolean> {
  const r = getRedis();
  if (!r) return memoryLimit(key, max, windowMs);
  const id = `${max}:${windowMs}`;
  let limiter = limiters.get(id);
  if (!limiter) {
    limiter = new Ratelimit({ redis: r, limiter: Ratelimit.slidingWindow(max, `${Math.max(1, Math.round(windowMs / 1000))} s` as `${number} s`), prefix: "cafe-rl" });
    limiters.set(id, limiter);
  }
  try { return (await limiter.limit(key)).success; }
  catch { return memoryLimit(key, max, windowMs); }
}

/** Best-effort client address for rate limiting. */
export const clientIp = (request: Request) => request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "anon";
