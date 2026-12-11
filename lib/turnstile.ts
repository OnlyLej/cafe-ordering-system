// lib/turnstile.ts
/** Verifies a Cloudflare Turnstile token. Tokens are single use, so a fresh one is needed for every request. */
export async function verifyTurnstile(token: string, remoteIp?: string | null) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !token) return false;
  const form = new URLSearchParams({ secret, response: token });
  if (remoteIp) form.set("remoteip", remoteIp);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form, cache: "no-store", signal: AbortSignal.timeout(6000) });
    const result = await r.json() as { success?: boolean };
    return r.ok && result.success === true;
  } catch { return false; }
}