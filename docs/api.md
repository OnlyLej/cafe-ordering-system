# API

## Purpose
Exact public and staff endpoints for the first working cash-only build.

## Prerequisites
Run the app and obtain a Firebase ID token from Google sign-in for protected endpoints.

## Response format
Success: `{ "data": ... }`. Failure: `{ "error": { "code": "...", "message": "..." } }`.

## Public endpoints
- `GET /api/v1/health` — deployment check.
- `GET /api/v1/menu` — visible categories and items.
- `POST /api/v1/reservations` — accepts `date`, `time`, `partySize`, `name`, `phone`, `notes`, optional `preOrderItems[{itemId,quantity,options}]`. Returns `id` and `guestToken`.
- `GET /api/v1/reservations?guestToken=...&phone=...` — guest lookup.
- `GET /api/v1/songs/search?q=...` — Deezer public search.

## Customer endpoints
All require `Authorization: Bearer <Firebase ID token>` unless noted.
- `GET /api/v1/auth/me` — identity and role.
- `GET /api/v1/reservations` — current user's reservations.
- `GET /api/v1/orders` — current user's orders.
- `POST /api/v1/songs/requests` — request a song while an order is active.
- `DELETE /api/v1/songs/requests/:id` — cancel your pending request.

## Staff endpoints
- `GET /api/v1/codes/lookup?code=ABC234` — reservation lookup; staff/admin only.
- `POST /api/v1/pos/start` with `{ "reservationId": "..." }` — activates a reservation and snapshots current menu prices server-side.
- `POST /api/v1/orders` — walk-in order creation with item snapshots.
- `PATCH /api/v1/orders/:id` — update status or items.
- `POST /api/v1/payments/cash` with `{ "orderId": "...", "tendered": 500 }` — cash-only payment. Server checks total, calculates change, marks paid, and awards points once.
- `GET /api/v1/songs/queue` — live queue polling endpoint.
- `PATCH /api/v1/songs/requests/:id` — approve, reject, reorder, or set playing/played.

## Admin endpoints
- `POST /api/v1/admin/menu/categories`
- `PATCH /api/v1/admin/menu/categories/:id`
- `DELETE /api/v1/admin/menu/categories/:id`
- `POST /api/v1/admin/menu/items`
- `PATCH /api/v1/admin/menu/items/:id`
- `DELETE /api/v1/admin/menu/items/:id`
- `POST /api/v1/admin/menu/option-groups`
- `GET /api/v1/admin/menu/versions`
- `POST /api/v1/admin/menu/publish`
- `GET/PATCH /api/v1/admin/songs/settings`

## Curl examples
```bash
curl http://localhost:3000/api/v1/menu
curl -X POST http://localhost:3000/api/v1/reservations -H 'content-type: application/json' -d '{"date":"2026-12-20","time":"10:00","partySize":2,"name":"Ada","phone":"09170000000","preOrderItems":[{"itemId":"latte","quantity":2,"options":[]}]}'
curl -X POST http://localhost:3000/api/v1/payments/cash -H "Authorization: Bearer $FIREBASE_ID_TOKEN" -H 'content-type: application/json' -d '{"orderId":"ORDER_ID","tendered":500}'
```

## Rate limits
Reservation creation: five per IP per hour. Guest lookup: ten per IP per hour. Use Upstash for shared Vercel limits; the current fallback is process-local.

## Expected result
There is no card, wallet, or online payment endpoint. The only payment transition is staff-confirmed cash.

## Troubleshooting
`SLOT_FULL` means capacity was reached; `CODE_NOT_FOUND` means the code is wrong or not confirmed; `ITEM_UNAVAILABLE` means the menu changed before the order started; `INSUFFICIENT_CASH` means tendered cash is below the server total.

## Added endpoints
| Method and path | Who | Purpose |
|---|---|---|
| `GET /api/v1/settings/public` | anyone | Name, hours, days off, reservation rules, feature toggles, receipt text |
| `PUT /api/v1/admin/settings` | owner | Save all cafe settings |
| `GET/POST /api/v1/admin/maintenance` | owner | Last cleanup result / run cleanup now |
| `PATCH /api/v1/orders/{id}/adjust` | staff | Discount, note, label on an unpaid order |
| `PATCH /api/v1/orders/{id}` | staff | Status change; accepts `reason` when voiding |
| `POST /api/v1/admin/songs/keepalive` | staff | Restart idle music (called by staff devices) |
| `GET /api/v1/cron/cleanup` | cron | Daily retention job (`Authorization: Bearer CRON_SECRET`) |
| `GET /api/v1/cron/tick` | cron | Optional 1-minute music keep-alive |

`POST /api/v1/pos/start` also accepts `discount`, `note` and `label`. `POST /api/v1/songs/requests` returns `playback: "started" | "queued"`. Lyrics are no longer proxied by this API; the browser component fetches them.

| `POST /api/v1/orders/{id}/revise` | staff* | Refund or edit a paid order (*owner, or staff when allowed) |
| `GET/POST /api/v1/admin/shifts` | staff | My shift, clock in/out, cash added/taken out; `onDuty` list |
| `GET/PUT /api/v1/admin/tables` | staff / owner | Floor plan |
| `POST /api/v1/admin/tables/{id}` | staff | Seat a reservation, waitlist party or walk-in; free the table |
| `GET/POST/PATCH /api/v1/admin/waitlist` | staff | Manage the waitlist |
| `GET/POST/DELETE /api/v1/waitlist` | public | Join, check place (id + token), leave |
| `GET/POST/DELETE /api/v1/admin/schedule` | staff read / owner write | Weekly schedule (`from`, `to`), add shift, copy week, delete |
| `POST/PATCH/DELETE /api/v1/admin/timeoff` | staff / owner | Request, decide, withdraw time off |
| `GET /api/v1/admin/report?date=YYYY-MM-DD` | owner | End-of-day report |
| `GET /api/v1/promos` | public | Promos running today |
| `GET/PUT /api/v1/admin/promos` | staff read / owner write | Manage promos |
| `GET/POST /api/v1/feedback` | public (receipt code) | Order summary / submit a rating |
| `GET /api/v1/admin/feedback` | owner | Averages and comments |

`POST /api/v1/payments/cash` also accepts `tip` and returns `feedbackCode`.
