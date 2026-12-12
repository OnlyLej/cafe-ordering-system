# Changelog

## 1.0.0 - 2026-12-09
- Added Next.js App Router scaffold, API-first menu and reservation flows, Firebase Admin integration, rules, indexes, seed data, OpenAPI, and deployment guides.

## 1.1.0 - Redesign and fixes
- New animated UI (framer-motion): hero, tilt cards, page progress bar, confetti, toasts, skeleton loaders, mobile tab bar.
- Song system: queue now includes previews, played songs leave the queue, pending songs are no longer public, blocklist matches title/artist, duplicates and per-person limits enforced, fresh preview URLs, auto-advance, search-as-you-type.
- Fixed: admin menu list returned 405; profile reservations never loaded; thrown auth errors caused 500s; server used UTC for reservation times (now Manila time); loyalty page hook-order crash; one bad menu document took down the whole menu.
- POS: auto lookup, walk-in orders, add items at the counter (server-priced), change calculator, new-order reset.
- Admin: dashboard with today's reservations/sales, full menu CRUD, categories, CSV import, staff sold-out toggle.
- Loyalty: `pointsPerPeso` now means pesos per point (default 10). Update `settings/general` in Firestore if you seeded 100.
- Help center renders the markdown guides.

## 1.2.0 - Spotify, kitchen board, analytics, hardening
- Music: full songs on the cafe speaker through Spotify, live "now playing" with progress bar, one synced lyric line (LRCLIB), staff play/pause/skip/volume, and playlist auto-fill when nobody has requested a song.
- Orders: kitchen board (`/kitchen`) and public order screen (`/status`); order status flow New, Preparing, Ready, Done. Paying no longer marks an order done.
- POS fixes: void an unpaid order, stock is counted and restored, resumed orders return clean data, sold-out toggle on the POS, printable receipt, bigger touch targets.
- Customers: live order tracking, remove orders from history, delete account (re-sign-in required, orders kept as anonymous sales records).
- Owner: sales and orders analytics (`/admin/analytics`), menu photo upload, stock counts, duplicate items, rename categories.
- Icons: every emoji replaced by one icon set (lucide) and a new favicon.
- Security: Spotify token encrypted at rest, security headers and CSP (report-only until `CSP_ENFORCE=1`), Turnstile on song requests, image upload checked by file signature, shared rate limiter (Upstash when configured).
- Quality: ESLint, Vitest unit tests, GitHub Actions CI (typecheck, lint, test, build).
- Performance: menu cached for 30s and cleared on every change, self-hosted fonts, cached lyrics/search/now-playing, immutable cache for menu photos.
- Accessibility: reduced-motion support, larger touch targets, labelled icon buttons, status regions, Escape closes dialogs, safe-area padding on phones, staff phone tab bar reaches POS, Kitchen and Admin.

## 1.3.0 - Member IDs, editable loyalty, owner settings
- Every customer gets a short member ID (shown on the Rewards page). Staff type it at the POS so walk-in orders, and reservations made without signing in, earn points for the right person.
- The loyalty program is editable at `/admin/loyalty`: pesos per point, minimum order, rounding, bonus days with a multiplier, per-order cap, welcome bonus, rewards, and manual point adjustments with a reason.
- New `/admin/settings`: cafe name, announcement banner, reservations on/off, seats per slot, minimum booking lead time, and staff management by email (no command line needed).
- Points history now labels adjustments and bonuses.
