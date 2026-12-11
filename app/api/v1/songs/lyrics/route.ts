// app/api/v1/songs/lyrics/route.ts
import { error, handle } from "@/lib/api";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { cleanTitle as clean, parseLrc, type Line } from "@/lib/lyrics";

type Lrc = { duration?: number; syncedLyrics?: string | null; plainLyrics?: string | null; instrumental?: boolean };
type Result = { synced: Line[] | null; plain: string | null; instrumental: boolean };

const cache = new Map<string, Result>();
const headers = { "User-Agent": "cafe-ordering-system (lyrics for the cafe playlist)" };

const get = (url: string) => fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(6000) }).catch(() => null);

/** Free lyrics from LRCLIB (no key). Time-synced where available, plain text otherwise. */
export const GET = handle(async (request: Request) => {
  const ip = clientIp(request);
  if (!(await rateLimit(`lyrics:${ip}`, 60, 60_000))) return error("RATE_LIMITED", "Slow down a little", 429);

  const u = new URL(request.url);
  const trackId = u.searchParams.get("trackId") ?? "";
  const title = u.searchParams.get("title")?.trim() ?? "";
  const artist = (u.searchParams.get("artist") ?? "").split(",")[0].trim();
  const dur = Number(u.searchParams.get("duration")) || 0;
  if (!title || !artist) return error("INVALID_REQUEST", "Missing title or artist");

  const key = trackId || `${title}|${artist}`;
  const hit0 = cache.get(key);
  if (hit0) return Response.json({ data: hit0 });

  let hit: Lrc | null = null;
  const g = new URLSearchParams({ track_name: title, artist_name: artist });
  if (dur) g.set("duration", String(dur));
  const r1 = await get(`https://lrclib.net/api/get?${g}`);
  if (r1?.ok) hit = await r1.json() as Lrc;

  if (!hit || (!hit.syncedLyrics && !hit.plainLyrics && !hit.instrumental)) {
    const s = new URLSearchParams({ track_name: clean(title), artist_name: artist });
    const r2 = await get(`https://lrclib.net/api/search?${s}`);
    const list = r2?.ok ? await r2.json() as Lrc[] : [];
    const near = list.filter(x => !dur || !x.duration || Math.abs(x.duration - dur) <= 4);
    hit = near.find(x => x.syncedLyrics) ?? near.find(x => x.plainLyrics) ?? null;
  }

  const data: Result = {
    synced: hit?.syncedLyrics ? parseLrc(hit.syncedLyrics) : null,
    plain: hit?.plainLyrics ?? null,
    instrumental: Boolean(hit?.instrumental),
  };
  if (cache.size >= 300) cache.delete(cache.keys().next().value as string);
  cache.set(key, data);
  return Response.json({ data });
});
