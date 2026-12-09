# POS staff guide

## Purpose
Run reservation and walk-in orders from a tablet. This system accepts cash only.

## Prerequisites
- Staff Google account with Firebase custom claim `role: staff` or `role: admin`.
- Menu seeded and item availability checked.
- Cash drawer with starting float.

## Opening shift
1. Open `/pos`.
2. Click **Sign in with Google** and confirm the account is the staff account.
3. Test a reservation lookup using a test code in a non-production environment.
4. Check `/menu` for sold-out items and tell the bar team.

## Reservation order
1. Ask the customer for the six-character code shown in their reservation page.
2. Enter it exactly; `O`, `0`, `I`, and `1` are never generated.
3. Confirm customer name, date, time, and party size.
4. Click **Start order**. This changes the reservation to arrived and creates the active order once.
5. The server loads current menu prices and creates immutable item snapshots. A menu item that became unavailable is rejected before the order starts.

## Cash payment
1. Confirm the order total shown by the server.
2. Enter the amount physically received in the drawer.
3. Click **Mark paid**.
4. Read the returned change amount to the customer and count it back.
5. Points are awarded only at this step, only for a linked Google account, and only once per order.

There is no card terminal or online payment step in this system.

## Walk-ins
Use `POST /api/v1/orders` with `source: "walkin"`, item IDs/prices from the POS, and optionally `uid` after member lookup. Keep the member attached before payment so points can be awarded.

## Code failures
- `CODE_NOT_FOUND`: re-enter the code; ask for the reservation page rather than guessing.
- `INVALID_STATUS`: reservation is cancelled, already used, completed, or otherwise not startable.
- `ITEM_UNAVAILABLE`: tell the customer the pre-order item sold out and use the current menu.
- `SLOT_FULL`: do not override capacity without admin approval.

## Expected result
An order proceeds active → preparing → ready → served → completed, and cash payment records tendered amount, change, staff ID, and payment time.

## Troubleshooting
Refresh the token by signing out/in after a role change. Never edit Firestore manually to force payment; use the API so the loyalty ledger remains idempotent.
