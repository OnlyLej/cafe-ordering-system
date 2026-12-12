# Configuration

## Purpose
Exact environment variables and admin settings for the cash-only cafe system.

## Prerequisites
Create `.env.local` from `.env.example` locally, or add variables in Vercel → Project → Settings → Environment Variables.

## Environment variables
- `NEXT_PUBLIC_FIREBASE_API_KEY`: Firebase Console → Project settings → Your apps → Web app config → `apiKey`.
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`: same config → `authDomain`.
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`: same config → `projectId`.
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`: same config → `messagingSenderId`.
- `NEXT_PUBLIC_FIREBASE_APP_ID`: same config → `appId`.
- `FIREBASE_PROJECT_ID`: Firebase project ID; server-only.
- `FIREBASE_CLIENT_EMAIL`: service account JSON → `client_email`; server-only.
- `FIREBASE_PRIVATE_KEY`: service account JSON → `private_key`; server-only. Keep the literal `\n` separators when putting it on one line in Vercel.
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`: optional Upstash REST credentials. Use them for shared rate limiting across Vercel instances.
- `YOUTUBE_API_KEY`: optional Google Cloud key with YouTube Data API v3 enabled.
- `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`: optional Spotify Developer app credentials.
- `NEXT_PUBLIC_APP_URL`: `http://localhost:3000` locally, or the exact production HTTPS origin.
- NEXT_PUBLIC_TURNSTILE_SITE_KEY: Cloudflare Turnstile site key; safe for browser use.
- TURNSTILE_SECRET_KEY: Cloudflare Turnstile secret key; server-only.

## Cash-only rule
There is no card processor or online payment gateway. Staff records cash through `POST /api/v1/payments/cash`; the server checks tendered amount, calculates change, marks the order paid, and awards loyalty points once.

## Firestore admin settings
Owners edit cafe settings at `/admin/settings` and the points program at `/admin/loyalty`. The notes below describe what those pages store.

Create `settings/general` with `cafeName`, `hours`, `capacity`, `slotLengthMin`, `codeGraceHours`, `taxRate` (default `0.12`), `pointsPerPeso` (default `100`), and `staffAllowlist` (Google email strings).

Create `songSettings/default` with `provider`, `playbackMode`, `moderationMode`, `limits`, `blocklist`, and `reviewTimeoutMin`.

Create `rewards/{id}` with `name`, `points`, and `active`.

## Steps
1. Set all required Firebase variables.
2. Start the app with `npm run dev`.
3. Seed sample settings with `npm run seed`.
4. Edit `settings/general` in Firestore or through the admin settings UI when available.
5. For Vercel, select Preview and Production separately so test settings do not leak into production.

## Expected result
Environment configuration is deploy-specific; menu, hours, tax, loyalty threshold, and music behavior are data-driven.

## Troubleshooting
If Admin SDK initialization fails, check that `FIREBASE_PRIVATE_KEY` holds the full PEM (begin/end lines included). `lib/firebase-admin.ts` normalizes the value defensively: surrounding whitespace and matching wrapping quotes are stripped, literal `\n`/`\r\n` escapes become real newlines, and the result is trimmed. If browser Firebase fails, verify every `NEXT_PUBLIC_*` variable existed before the build.

## Cafe settings stored in Firestore (`settings/general`)
Edited in the admin UI, not in code. See the [Owner guide](/docs?g=guide-owner-admin) for what each does. Defaults live in `lib/general.ts`.

Keys: `cafeName`, `tagline`, `address`, `phone`, `announcement`, `hours[7]` (0 = Sunday), `daysOff[]`, `reservationsOpen`, `seatsPerSlot`, `minLeadMinutes`, `maxAdvanceDays`, `maxPartySize`, `slotIntervalMinutes`, `lastSeatingMinutes`, `preOrders`, `features{songs,lyrics,explicitSongs,showRequesterNames}`, `pos{...}`, `retention{...}`, `customerScreen{...}`.

## Extra environment variables
| Variable | Purpose |
|---|---|
| `CRON_SECRET` | Protects `/api/v1/cron/cleanup` (Vercel Cron sends it automatically) and `/api/v1/cron/tick` (external pinger). |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Captcha. It only appears in a pop-up after pressing Add (songs) or Confirm (reservations). |
