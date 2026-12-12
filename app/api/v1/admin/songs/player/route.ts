// app/api/v1/admin/songs/player/route.ts
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { error, handle, parse } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { playerControl, playerState } from "@/lib/spotify";
import { clearNowPlayingCache } from "@/lib/music";

export const dynamic = "force-dynamic";

const body = z.object({ action: z.enum(["play", "pause", "next", "previous", "volume"]), volume: z.number().min(0).max(100).optional() });

function explain(e: unknown) {
  const m = e instanceof Error ? e.message : "";
  if (m === "SPOTIFY_NOT_CONNECTED") return error("SPOTIFY_NOT_CONNECTED", "Spotify isn't connected yet. The owner can connect it in the admin panel.", 409);
  if (/_404$/.test(m) || m === "SPOTIFY_NO_DEVICE") return error("NO_DEVICE", "No active speaker. Open Spotify on the cafe device and play a song.", 409);
  if (/_403$/.test(m)) return error("PREMIUM_REQUIRED", "Spotify refused the command. Premium is required, and some devices don't allow volume changes.", 409);
  return null;
}

/** Speaker status for the staff panel. */
export const GET = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  try {
    const info = (await adminDb.collection("songSettings").doc("player").get()).data();
    return Response.json({ data: { ...(await playerState()), lastError: (info?.lastError as string | null | undefined) ?? null, pausedByStaff: Boolean(info?.pausedByStaff) } });
  }
  catch (e) { const r = explain(e); if (r) return r; throw e; }
});

/** Play, pause, skip or change volume on the cafe speaker. Pausing also stops auto-fill from restarting music. */
export const POST = handle(async (request: Request) => {
  const staff = await requireUser(request, ["staff", "admin"]);
  if (!(await rateLimit(`player:${staff.uid}`, 60, 60_000))) return error("RATE_LIMITED", "Slow down a little", 429);
  const { action, volume } = parse(body, await request.json().catch(() => ({})));
  if (action === "volume" && volume === undefined) return error("INVALID_REQUEST", "volume is required");
  try { await playerControl(action, volume); }
  catch (e) { const r = explain(e); if (r) return r; throw e; }
  clearNowPlayingCache();
  if (action === "pause" || action === "play") await adminDb.collection("songSettings").doc("player").set({ pausedByStaff: action === "pause", at: Date.now() }, { merge: true });
  return Response.json({ data: { ok: true } });
});
