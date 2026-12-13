# Changelog

## Unreleased

- Promos by day, time, date range and minimum spend, applied automatically. Service charge and tips (tracked in drawer and report).
- Customer feedback from a receipt link, with an owner dashboard. Filipino language option and dark mode for the public pages.

- Daily sales and cash report (print, CSV), low-stock alerts on the dashboard, optional reservation capacity from the floor plan.

- Option: explicit songs wait for staff approval instead of auto-playing.

- Staff schedule (weekly view, add shifts, copy week) and time-off requests with owner approval.

- Refunds and editing paid orders (reason required, stock, points and cash drawer follow, full history). Cashier and barista names on orders, kitchen cards and receipts.
- Staff shifts with clock-in, opening float, paid in/out and a counted drawer at clock-out with variance.
- Floor plan editor, live table map with seating, and a public waitlist with live place in line.
- Receipt printer choice (roll or normal printer). Customer screen is text only with stable enter/exit animations; busy-hours chart, dashboard cards, song rows, captcha pop-up and settings inputs fixed for mobile.

- Opening hours per weekday and days off (single dates or ranges), enforced on the server and shown in the footer and home page.
- Reservations use a calendar date picker; slots come from the hours; party size, lead time and booking window are settings.
- Many settings are now toggles; new sections for reservations, music, POS and receipts, customer screen and data retention.
- POS: discounts, tax, table label, kitchen note, void reason, resume unpaid orders; receipts print alone at 58/80 mm.
- Music: a new request starts immediately when the speaker is idle; auto-fill playlist restarts when the speaker is idle (staff devices, song page or cron); finished songs are deleted; songs can be switched off.
- Lyrics now use the open-source am-lyrics component; the home-made lyrics code and API were removed.
- Turnstile appears in a pop-up only after pressing Add or Confirm.
- Customer screen shows content only. Page transitions, animated switches, mobile spacing and 16 px inputs.
- Reservations auto-delete after N days; old orders shrink to minimal records. Help center rebuilt with a staff manual and all guides.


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
