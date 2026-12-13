# Data model

## Purpose
Firestore collections and relationships.

## Prerequisites
Deploy the supplied rules and indexes.

## Collections
- `users/{uid}`: email, displayName, photoURL, role, points, memberCode.
- `memberCodes/{code}`: uid. Reserves each short member ID so two customers never share one. Staff type this ID at the POS to give a walk-in order's points to a member.
- `settings/loyalty`: the points program the owner edits at `/admin/loyalty` (enabled, pesosPerPoint, minSpend, rounding, bonusDays, bonusMultiplier, maxPointsPerOrder, welcomeBonus).
- `settings/general`: cafeName, announcement, reservationsOpen, seatsPerSlot, minLeadMinutes. Edited at `/admin/settings`.
- `menuCategories/{id}`: name, order, visible, schedule, icon, coverImage.
- `menuItems/{id}`: categoryId, name, description, price, imageUrl, tags, allergens, prepTime, available, visible, featured, order, optionGroupIds, stock, priceRules.
- `optionGroups/{id}`: name, type, required, min, max, options.
- `menuDrafts`, `menuVersions`: snapshots, actor, timestamps.
- `reservations/{id}`: date, time, partySize, name, phone, notes, status, code, codeUsedAt, guestToken, uid, preOrderItems.
- `orders/{id}`: reservationId, uid, source, status, paymentStatus, item snapshots, totals, pointsAwarded.
- `songRequests/{id}`: orderId, provider, trackId, title, artist, artUrl, durationMs, explicit, status, reviewReason, decidedBy, votes.
- `songSettings/default`, `rewards`, `reviews`, `loyaltyTransactions`, `auditLogs`, `settings`.

## Indexes
The supplied index file covers reservation capacity lookup and menu ordering. Add composite indexes only from Firestore's generated index links.

## Example
```json
{"source":"reservation","status":"active","paymentStatus":"unpaid","items":[{"name":"Cafe Latte","price":160,"quantity":1}],"totals":{"subtotal":160,"tax":19.2,"total":179.2}}
```

## Expected result
Past orders retain immutable item snapshots.

## Troubleshooting
Missing-index errors are fixed by deploying `firestore.indexes.json`.

## Retention and minimal records
- `songRequests`: deleted when finished, cancelled, rejected, or after `songStaleHours`.
- `reservations`: deleted `reservationDays` after `date`.
- `orders`: after `orderCompactDays` become `{ items[{name,price,quantity}], totals{total, discount?}, status, paymentStatus, uid, createdAt, paidAt, pointsEarned, compacted: true }`. Deleted after `orderDeleteDays` when set.
- `auditLogs`: deleted after 90 days.
- `settings/maintenance`: `lastRunAt`, `lastResult`, `ordersCompactedUpTo`.
- `songSettings/nowPlaying`: the request currently on the speaker. `songSettings/player`: staff pause flag and last auto-play error.
- New order fields: `discount`, `note`, `label`, `voidReason`, `totals.{subtotal,discount,tax,total}`.

## Shifts, drawer, tables, waitlist, refunds
- `shifts`: `{staffId, staffName, status open|closed, openingFloat, clockIn, clockOut, closingCount, expected, variance, totals}`.
- `drawerEntries`: `{shiftId, type sale|refund|extra|paid_in|paid_out, amount (signed), orderId, staffName, reason}`. Deleted after `retention.shiftDays`.
- `tables`: `{name, seats, x, y (percent), shape, active, status free|occupied, partyName, partySize, reservationId, waitlistId, seatedAt}`.
- `waitlist`: `{name, phone, partySize, status waiting|notified|seated|left, token, createdAt}`. Deleted after 24 hours.
- Orders gain `cashierName`, `paidByName`, `baristaId`, `baristaName`, `revisions[]` (`at, by, reason, before, after, delta`), `refundedTotal`; a fully refunded order has `status: cancelled`, `paymentStatus: refunded`.

- `schedule`: `{date, staffId, staffName, start, end, role?, note?}`. `timeOff`: `{staffId, staffName, startDate, endDate, reason, status pending|approved|declined}`. Both deleted after `retention.shiftDays`.

## Promos, tips, feedback
- `promos`: `{name, type percent|amount, value, days[], from?, to?, startDate?, endDate?, minSpend?, active}`.
- Orders: `rates{tax,service}` (the rates at the time, so later edits never change old prices), `totals.service`, `tip`, `feedbackCode`, `rated`, `discount.promoId`.
- `feedback` (doc id = order id): `{rating, comment, cashierName, baristaName, items[], createdAt}`. Deleted after `retention.feedbackDays`.
- Drawer entries gain type `tip`.
