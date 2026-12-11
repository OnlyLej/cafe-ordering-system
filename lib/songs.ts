import { adminDb } from "./firebase-admin";
import { plain } from "./api";
import { songSettingsSchema } from "./validation";

/** Statuses that are visible to the room and eligible to play. */
export const LIVE_STATUSES = ["autoqueued", "approved"];
/** Statuses that still count against a person's request limit. */
export const WAITING_STATUSES = ["autoqueued", "approved", "pending"];

export async function getSettings() {
  const snap = await adminDb.collection("songSettings").doc("default").get();
  const parsed = songSettingsSchema.safeParse(snap.data() ?? {});
  return parsed.success ? parsed.data : songSettingsSchema.parse({});
}

export function publicSong(id: string, data: Record<string, unknown>) {
  const x = plain(data);
  return {
    id, trackId: String(x.trackId ?? ""), title: String(x.title ?? ""), artist: x.artist ? String(x.artist) : undefined,
    albumArt: x.albumArt ? String(x.albumArt) : undefined, durationMs: Number(x.durationMs ?? 0), provider: String(x.provider ?? "deezer"),
    status: String(x.status ?? ""), previewUrl: x.previewUrl ? String(x.previewUrl) : undefined,
    requestedBy: x.requestedBy ? String(x.requestedBy) : undefined, createdAt: x.createdAt as string | undefined,
  };
}

export const byCreated = (a: { createdAt?: string }, b: { createdAt?: string }) => String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? ""));
