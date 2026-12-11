// app/api/v1/admin/songs/spotify/login/route.ts
import { randomBytes } from "crypto";
import { adminDb } from "@/lib/firebase-admin";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { redirectUri } from "@/lib/spotify";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  await requireUser(request, ["admin"]);
  const state = randomBytes(16).toString("hex");
  await adminDb.collection("songSettings").doc("spotifyState").set({ state, exp: Date.now() + 10 * 60_000 });
  const p = new URLSearchParams({
    client_id: process.env.SPOTIFY_CLIENT_ID!,
    response_type: "code",
    redirect_uri: redirectUri(),
    scope: "user-read-playback-state user-modify-playback-state user-read-currently-playing",
    state,
  });
  return Response.json({ data: { url: `https://accounts.spotify.com/authorize?${p}` } });
});