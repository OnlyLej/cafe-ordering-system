# Data model

## Purpose
Firestore collections and relationships.

## Prerequisites
Deploy the supplied rules and indexes.

## Collections
- `users/{uid}`: email, displayName, photoURL, role, points, memberCode.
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
