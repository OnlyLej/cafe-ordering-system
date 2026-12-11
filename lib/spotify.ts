// lib/spotify.ts
import { adminDb } from "./firebase-admin";
import { decrypt, encrypt, isEncrypted } from "./crypto";

const basic = () => "Basic " + Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString("base64");
export const redirectUri = () => `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/admin/songs/spotify/callback`;

async function tokenRequest(params: Record<string, string>) {
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: basic(), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`Spotify token ${r.status}`);
  return r.json() as Promise<{ access_token: string; expires_in: number; refresh_token?: string }>;
}

export const exchangeCode = (code: string) =>
  tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri() });

let appTok: { value: string; exp: number } | null = null;

/** App-level token, used for search only. Reused until about a minute before it expires. */
export async function appAccessToken() {
  if (appTok && appTok.exp > Date.now() + 60_000) return appTok.value;
  const t = await tokenRequest({ grant_type: "client_credentials" });
  appTok = { value: t.access_token, exp: Date.now() + t.expires_in * 1000 };
  return t.access_token;
}

let userTok: { value: string; exp: number } | null = null;

/** Cafe account token, used to control playback. Cached so frequent polling doesn't refresh it every time. */
async function userAccessToken() {
  if (userTok && userTok.exp > Date.now() + 60_000) return userTok.value;
  const snap = await adminDb.collection("songSettings").doc("spotify").get();
  const stored = snap.data()?.refreshToken as string | undefined;
  if (!stored) throw new Error("SPOTIFY_NOT_CONNECTED");
  const refresh = decrypt(stored);
  const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: refresh });
  // Rotated tokens are saved encrypted, and an older plain-text token is upgraded the first time it is used.
  if (t.refresh_token || !isEncrypted(stored)) await snap.ref.update({ refreshToken: encrypt(t.refresh_token ?? refresh) });
  userTok = { value: t.access_token, exp: Date.now() + t.expires_in * 1000 };
  return t.access_token;
}

export async function queueTrack(trackId: string) {
  const token = await userAccessToken();
  const auth = { Authorization: `Bearer ${token}` };
  const uri = `spotify:track:${trackId}`;

  const q = await fetch(`https://api.spotify.com/v1/me/player/queue?uri=${encodeURIComponent(uri)}`, { method: "POST", headers: auth });
  if (q.ok) return;
  if (q.status !== 404) throw new Error(`SPOTIFY_QUEUE_${q.status}`);

  // No active device: start the song on the first available one instead.
  const d = await fetch("https://api.spotify.com/v1/me/player/devices", { headers: auth, cache: "no-store" });
  const devices = d.ok ? ((await d.json()) as { devices?: { id: string | null; is_restricted: boolean }[] }).devices ?? [] : [];
  const device = devices.find(x => x.id && !x.is_restricted);
  if (!device?.id) throw new Error("SPOTIFY_NO_DEVICE");

  const p = await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${device.id}`, {
    method: "PUT",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ uris: [uri] }),
  });
  if (!p.ok) throw new Error(`SPOTIFY_PLAY_${p.status}`);
}

export type SpotifyItem = { id: string; name: string; duration_ms: number; artists: { name: string }[]; album: { images?: { url: string }[] } };

/** What the cafe account is playing right now. Returns null when nothing is playing. */
export async function currentlyPlaying() {
  const token = await userAccessToken();
  const r = await fetch("https://api.spotify.com/v1/me/player/currently-playing", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (r.status === 204) return null;
  if (!r.ok) throw new Error(`SPOTIFY_NOW_${r.status}`);
  const b = await r.json() as { is_playing: boolean; progress_ms: number | null; currently_playing_type?: string; item: SpotifyItem | null };
  if (!b.item || b.currently_playing_type !== "track") return null;
  return { isPlaying: b.is_playing, progressMs: b.progress_ms ?? 0, item: b.item };
}

const api = (path: string, init: RequestInit, token: string) =>
  fetch(`https://api.spotify.com/v1${path}`, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` }, cache: "no-store" });

async function pickDevice(token: string) {
  const d = await api("/me/player/devices", {}, token);
  const devices = d.ok ? ((await d.json()) as { devices?: { id: string | null; is_active: boolean; is_restricted: boolean }[] }).devices ?? [] : [];
  const usable = devices.filter(x => x.id && !x.is_restricted);
  return usable.find(x => x.is_active)?.id ?? usable[0]?.id ?? null;
}

/** Starts a playlist on the cafe speaker, shuffled. Used to keep music going when nobody has requested anything. */
export async function startPlaylist(playlistId: string) {
  const token = await userAccessToken();
  const device = await pickDevice(token);
  if (!device) throw new Error("SPOTIFY_NO_DEVICE");
  await api(`/me/player/shuffle?state=true&device_id=${device}`, { method: "PUT" }, token);
  const r = await api(`/me/player/play?device_id=${device}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ context_uri: `spotify:playlist:${playlistId}` }) }, token);
  if (!r.ok) throw new Error(`SPOTIFY_PLAY_${r.status}`);
}

/** Plays one track right now on the cafe speaker. */
export async function startTrack(trackId: string) {
  const token = await userAccessToken();
  const device = await pickDevice(token);
  if (!device) throw new Error("SPOTIFY_NO_DEVICE");
  const r = await api(`/me/player/play?device_id=${device}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uris: [`spotify:track:${trackId}`] }) }, token);
  if (!r.ok) throw new Error(`SPOTIFY_PLAY_${r.status}`);
}

export type PlayerAction = "play" | "pause" | "next" | "previous" | "volume";

/** Staff controls for the cafe speaker. */
export async function playerControl(action: PlayerAction, volume?: number) {
  const token = await userAccessToken();
  const calls: Record<PlayerAction, [string, string]> = {
    play: ["/me/player/play", "PUT"], pause: ["/me/player/pause", "PUT"], next: ["/me/player/next", "POST"], previous: ["/me/player/previous", "POST"],
    volume: [`/me/player/volume?volume_percent=${Math.max(0, Math.min(100, Math.round(volume ?? 50)))}`, "PUT"],
  };
  const [path, method] = calls[action];
  const r = await api(path, { method }, token);
  if (!r.ok) throw new Error(`SPOTIFY_CONTROL_${r.status}`);
}

/** Speaker state for the staff panel. */
export async function playerState() {
  const token = await userAccessToken();
  const r = await api("/me/player", {}, token);
  if (r.status === 204) return { active: false as const };
  if (!r.ok) throw new Error(`SPOTIFY_STATE_${r.status}`);
  const b = await r.json() as { is_playing: boolean; device?: { name?: string; volume_percent?: number | null; supports_volume?: boolean } };
  return { active: true as const, isPlaying: b.is_playing, device: b.device?.name ?? "Speaker", volume: b.device?.volume_percent ?? null, canSetVolume: b.device?.supports_volume !== false };
}
