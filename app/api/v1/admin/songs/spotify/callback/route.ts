// app/api/v1/admin/songs/spotify/callback/route.ts
import { adminDb } from "@/lib/firebase-admin";
import { exchangeCode } from "@/lib/spotify";
import { encrypt } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const back = (q: string) => Response.redirect(new URL(`/admin?spotify=${q}`, url.origin).toString());
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const ref = adminDb.collection("songSettings").doc("spotifyState");
  const saved = (await ref.get()).data();
  if (!code || !state || !saved || saved.state !== state || saved.exp < Date.now()) return back("failed");
  await ref.delete();
  try {
    const t = await exchangeCode(code);
    await adminDb.collection("songSettings").doc("spotify").set({ refreshToken: encrypt(t.refresh_token ?? ""), connectedAt: Date.now() });
  } catch { return back("failed"); }
  return back("connected");
}
