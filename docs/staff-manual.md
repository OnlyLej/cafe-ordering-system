# Staff manual

For everyone who works a shift. No technical knowledge needed. The owner sets the rules in **Admin → Cafe settings**; this page explains how to work with them.

## Before you start
1. Open the site on your phone, tablet or the counter computer and tap **Sign in** (Google). Your account must be added as staff by the owner. If you only see customer pages, ask the owner, then sign out and back in.
2. Keep one device signed in and open all day (the kitchen tablet is perfect). While a staff member is signed in, the site keeps the cafe music going by itself.
3. Check the top of the **Admin** page: the banner tells you if music is off, and the "Today's reservations" list shows who is coming.

## Clock in, and the cash drawer
Open **Admin → Shifts & cash drawer** (or tap the amber "not clocked in" note on the POS).
1. **Clock in** at the start of your shift: count the cash in the drawer and type it as your **opening cash**.
2. Cash sales, refunds and extra payments are added to *your* drawer automatically while you are clocked in.
3. Use **Cash added or taken out** for anything else (change from the safe, paying a supplier). Always write a reason.
4. At the end, tap **Count the drawer and clock out**, count the cash and type the total. The screen tells you if it is over or short. The owner can see every shift.
If the owner turned on "Require clock-in", payments are blocked until you clock in.

## Your schedule and time off
Open **Admin → Schedule & time off**.
- The week view shows everyone's shifts (yours are highlighted) and who is off. Use the arrows to change week.
- **Request time off**: choose the first and last day and an optional reason. The owner approves or declines; the status shows under *My time off*. You can withdraw a request before it is decided.
- The owner builds the schedule, and approved time off blocks scheduling that person.

## Opening hours and days off
- Hours and holidays are set by the owner (Admin → Cafe settings → Opening hours / Days off).
- Customers cannot book outside those hours or on a day off. If you need to close unexpectedly, tell the owner or switch **Accept online reservations** off.

## Taking an order at the counter (POS)
Open **POS** from the bottom bar.

**A guest with a reservation**
1. Choose **Reservation code** and type the 6-character code. The booking and any pre-order appear.
2. Add more items if they ask, then press **Start order**. The order goes to the kitchen at once.

**A walk-in**
1. Choose **Walk-in**, tap items to add them, press **Start walk-in order**.

**Optional extras before you start**
- **Table / name** and **Kitchen note** (for example "no ice") show on the kitchen board and the receipt.
- **Discount**: choose % or ₱, enter the amount and a reason (senior, staff, promo). The owner can switch discounts off or cap them.
- **Loyalty member ID**: if the guest reads out their 6-character member ID, points go to them.

**Taking payment**
1. Tap a quick-cash button or type the cash received. The screen shows the change due.
2. Press **Mark paid**. Give the change shown, then **Receipt** if they want one.
3. Tax (if the owner set one) is added automatically after any discount.

**Who handled the order**
Your name is saved as the cashier. Pick the **Barista** in the order form (staff on shift appear in the list), or leave it empty: whoever presses **Start preparing** in the kitchen becomes the barista. Both names show on the kitchen card and the receipt.

**Refunds and editing a paid order**
1. On the POS open **Paid orders: refund or edit** and press **Refund / edit** on the order.
2. Lower the quantity (or remove a line) to refund, and/or add items to charge more. The screen shows how much cash to give back or collect.
3. Choose or type a **reason** (required) and press **Save changes**. A full refund cancels the order.
4. Points, stock and your cash drawer are updated automatically, and the change is saved with your name.
By default only the owner can do this; the owner can allow staff in Cafe settings.

**Mistakes**
- Wrong order, not yet paid: **Void this order** (you may be asked for a reason). Stock goes back.
- Paid orders cannot be voided here; ask the owner.
- Closed the page by accident? Open **POS**: all **Unpaid orders** are listed on the right with a **Take payment** button.
- Forgot a discount: on the payment panel use **Add a discount** (unpaid orders only).

## Receipts
- Press **Receipt** after payment. The browser print window opens with a slip sized for the paper width the owner chose (58 mm or 80 mm). Choose your receipt printer and print.
- First time on a new printer: in the print window set **Margins: None** and turn **Headers and footers** off.
- The owner can make receipts print automatically after payment.
- If nothing prints, see *Receipt problems* below.

## Kitchen board
Open **Kitchen**.
- New orders appear in **New**. Press **Start preparing**, then **Mark ready**.
- An order turns red after 10 minutes waiting.
- When the guest has their order and has paid, press **Handed over**. A "Waiting for payment" button means the POS payment is missing.
- Turn on **New order sound** (tap once so the browser allows sound).

## Customer screen (TV)
Open **/status** on the counter TV (or press **Customer screen** on the kitchen page). It shows only order numbers: **Preparing** and **Ready**. It has no menu or footer, so it is safe to leave on all day. Tip: press F11 for full screen. The owner can enlarge the numbers or hide the now-playing bar in settings.

## Floor, tables and the waitlist
Open **Floor** (Admin → Floor & waitlist).
- The map shows tables: green is free, orange is taken. Tap a table.
- **Free table**: seat a reservation (it is marked as arrived), seat a waiting party, or seat a walk-in. Tables too small for the party are flagged.
- **Taken table**: when guests leave, press **Guests left: free table**.
- **Waitlist**: guests join from the **Waitlist** page on their phone (or you add them by hand). Press **Notify** when their table is ready; they see it on their screen. Remove people who leave. The list clears itself after a day.
- The owner draws the map in **Admin → Floor plan** (drag tables into place).

## Reservations
- The **Admin** page lists today's reservations with their codes and status.
- Status: pending (booked), arrived (an order was started), cancelled.
- Guests can cancel their own booking from **My account**. Old reservations are deleted automatically after the number of days the owner chose.

## Music
Open **Songs** (guests see the same page) or **Admin → Speaker**.
- **Speaker controls**: previous, play/pause, skip, volume. If you pause on purpose, the music stays paused until you press play (the pause lasts up to 6 hours, then music may restart by itself).
- Guests add songs; they play in order. If the speaker was idle, a new request starts playing right away instead of waiting behind the last song.
- When nobody has requested anything, the owner's playlist plays by itself.
- **Admin → Song requests**: remove a song (✕ or **Remove**). In "Approve first" mode, approve or reject requests under **Waiting for approval**.
- Finished songs are deleted automatically.
- If the page says **No active speaker**: open Spotify on the cafe device (phone/tablet/computer), play any song for a second, then pause it. Check the status line under the speaker controls for the exact reason.
- If the owner switched songs off, the Songs page and menu entry disappear.

## Closing time
1. Finish or void every open order (Kitchen board should be empty; POS "Unpaid orders" empty).
2. Pause the music if you want silence overnight.
3. Count the cash against **Cash collected** on the Admin page.

## Problems and quick fixes
| Problem | Do this |
|---|---|
| "Staff access only" | Ask the owner to add your Google email, then sign out and in. |
| Reservation code not found | Check for O/0 and I/1 mix-ups (codes never contain O, 0, I or 1). Ask the guest for their phone number and look them up in the Admin list. |
| Item "sold out" at POS | Tap the ⊘ button beside the item to toggle sold out / back in stock. |
| Refund button says "Only the owner can" | Ask the owner to allow staff refunds in Cafe settings → POS. |
| Music silent | See the Music section; check the status line below the speaker controls. |
| Screen not updating | Pull to refresh. The kitchen board refreshes every 5 seconds. |

### Receipt problems
- Blank or very long page: update the browser, and print from Chrome or Edge. The receipt is built to print alone (the website is hidden while printing).
- Wrong width: ask the owner to set the paper width in settings, and choose the same size in the printer dialog.
- Nothing happens on a phone: use the share/print option of your phone, or print from the counter computer.

## Promos, tips and service charge
- **Promos**: if the owner set up promos (for example Monday 20% off, or a 2 to 4 PM happy hour) the best one is applied automatically when you start an order, and shows as the discount reason. A discount you type by hand replaces it. Promos never stack.
- **Service charge**: added automatically on top of the order after discounts, if the owner set one.
- **Tips**: when you take payment tap *No tip*, 5%, 10%, 15% or type an amount. The screen shows what the customer pays. Tips go in your cash drawer but are not counted as sales.
- **Rating link**: every receipt prints a link where the customer can rate their order. Ratings are saved with the barista and cashier names.
