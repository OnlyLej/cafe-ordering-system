# The Daily Grind Cafe

Reservations, pre-orders, a counter POS with receipts, a kitchen board, a customer screen, loyalty points, and a room playlist with synced lyrics. Next.js (App Router), TypeScript, Firebase/Firestore, Tailwind, Vercel.

## What's inside
- **Customers**: live menu, date-picker reservations with pre-order, rewards, song requests with word-by-word lyrics.
- **Staff**: POS (discounts, notes, tax, resume unpaid orders, printable receipts), kitchen board, speaker controls, song moderation.
- **Owner**: opening hours and days off, dozens of on/off settings, menu manager, analytics, loyalty, team, data retention.
- **Customer screen** (`/status`): content only, no navigation or footer, for the counter TV.

## Quick start
1. Node 20+. Copy `.env.example` to `.env.local` and fill the Firebase values.
2. `npm install`, `npm run seed`, `npm run dev`.
3. Grant yourself the owner role: `npm run grant-role` (see the Owner guide).
4. Open `/admin/settings` and set your hours.
5. `npm run check` runs typecheck, lint and tests.

## Documentation
Everything is also available in the app at **/docs** (the Help center).

| Who | Read |
|---|---|
| Staff | [Staff manual](docs/staff-manual.md) · [POS](docs/guide-pos-staff.md) · [Music](docs/guide-songs-staff.md) · [Menu](docs/guide-menu-manager.md) · [Troubleshooting](docs/troubleshooting.md) |
| Owner | [Owner guide](docs/guide-owner-admin.md) · [Runbook](docs/runbook.md) · [Deployment checklist](docs/deployment-checklist.md) |
| Customers | [Customer guide](docs/guide-customer.md) |
| Setup | [Local](docs/setup-local.md) · [Firebase](docs/setup-firebase.md) · [Vercel](docs/setup-vercel.md) · [Spotify](docs/setup-spotify-premium.md) · [Redis](docs/setup-redis.md) |
| Technical | [Configuration](docs/configuration.md) · [Architecture](docs/architecture.md) · [Data model](docs/data-model.md) · [API](docs/api.md) · [Security](docs/security.md) · [Testing](docs/testing.md) · [Contributing](docs/contributing.md) |

## Credits
Lyrics are rendered by [`@uimaxbai/am-lyrics`](https://github.com/uimaxbai/apple-music-web-components) (MPL-2.0); it shows its own source attribution under the lyrics.

## Structure
`app/` pages and API routes, `components/` UI, `lib/` logic (settings, hours, music, pricing, cleanup), `docs/` guides, `tests/`.
