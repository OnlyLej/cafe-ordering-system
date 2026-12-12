// app/api/v1/songs/search/route.ts
import { error, handle } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { appAccessToken } from "@/lib/spotify";
import { getGeneral } from "@/lib/settings";

type SpotifyTrack = { id: string; name: string; duration_ms: number; explicit: boolean; artists: { name: string }[]; album: { images?: { url: string }[] } };

const cache = new Map<string, { exp: number; data: unknown[] }>();

export const GET = handle(async (request: Request) => {
  const general = await getGeneral();
  if (!general.features.songs) return error("SONGS_OFF", "Song requests are switched off right now.", 403);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  if (!(await rateLimit(`search:${ip}`, 40, 60_000))) return error("RATE_LIMITED", "Slow down a little", 429);
  const q = new URL(request.url).searchParams.get("q")?.trim();
  if (!q || q.length < 2) return error("INVALID_REQUEST", "Type at least two letters to search");

  const key = q.toLowerCase();
  const hit = cache.get(key);
  const visible = (rows: unknown[]) => (general.features.explicitSongs ? rows : (rows as { explicit: boolean }[]).filter(t => !t.explicit));
  if (hit && hit.exp > Date.now()) return Response.json({ data: visible(hit.data) });

  const token = await appAccessToken();
  const r = await fetch(`https://api.spotify.com/v1/search?type=track&limit=10&q=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (r.status === 429) return error("RATE_LIMITED", "Search is busy, try again in a few seconds", 429);
  if (!r.ok) return error("SEARCH_UNAVAILABLE", "Music search is unavailable right now", 502);
  const body = await r.json() as { tracks?: { items?: SpotifyTrack[] } };
  const data = (body.tracks?.items ?? []).map(t => ({
    provider: "spotify", trackId: t.id, title: t.name, artist: t.artists.map(a => a.name).join(", "),
    albumArt: t.album.images?.[1]?.url ?? t.album.images?.[0]?.url, durationMs: t.duration_ms, explicit: t.explicit,
  }));
  if (cache.size >= 200) cache.delete(cache.keys().next().value as string);
  cache.set(key, { exp: Date.now() + 5 * 60_000, data });
  return Response.json({ data: visible(data) });
});
