# Owner guide

## Roles
- **Customer**: reserve, request songs, earn points.
- **Staff**: POS, kitchen, speaker, song moderation, today's overview.
- **Owner (admin)**: everything, including settings, analytics, loyalty, menu publishing and team.
Add staff in **Admin → Cafe settings → Team** (they must have signed in once). Grant the first owner with `npm run grant-role`.

## Cafe settings (Admin → Cafe settings)
Press **Save settings** at the bottom after changes. They reach the site within about a minute.

| Section | What you control |
|---|---|
| Cafe details | Name, tagline, address, phone, announcement banner |
| Opening hours | Open/closed and times for each weekday (Manila time) |
| Days off | Holidays and closures, single dates or ranges, with a reason |
| Reservations | On/off, pre-orders on/off, seats per slot, largest party, lead time, how far ahead, last booking before closing, slot length |
| Waitlist & tables | Table map and online waitlist on/off |
| Music | Song requests on/off, lyrics, explicit songs, **explicit songs need approval**, requester names |
| POS & receipts | Tax %, discounts and cap, kitchen notes, void reason, **staff refunds**, **require clock-in**, cashier/barista on receipts, printer type (receipt roll or normal printer), paper width, header/footer |
| Customer screen | Now-playing bar, item counts, extra-large numbers |
| Data retention | Reservation deletion, order shrinking/deletion, stuck songs, **Clean up now** |

## Data retention
- Reservations are deleted *N* days after their date (default 7).
- Orders older than *N* days (default 30) are cut to a minimal record: date, items (name, price, quantity), totals, payment status. Sales analytics keep working. Optionally delete them entirely after *M* days.
- Finished songs are deleted the moment they finish; stuck ones after 24 h.
- Audit logs older than 90 days are deleted.
The job runs daily (Vercel Cron, or whenever staff open the dashboard) and by **Clean up now**.

## Daily checks
Dashboard numbers, speaker connected, today's reservations, and cash collected versus the till.

## Other owner pages
Menu manager (edit, publish), Sales & orders, Loyalty program. See their guides.

## Floor plan, shifts and refunds
- **Admin → Floor plan**: add tables, drag them into place, set seats and shape, save.
- **Admin → Shifts & cash drawer**: you see every staff shift, expected cash, counted cash and the variance. Records are deleted after the retention period (default 90 days).
- **Refunds and edits of paid orders**: owners always can; allow staff with *Staff can refund and edit paid orders*. Each change records who, why and how much in the order's history.
- **Receipt printer**: if you are not sure, choose "Normal printer (A4 / Letter)" in Cafe settings; it works with any printer. Switch to "Receipt roll" when you buy a thermal printer (58 or 80 mm).

## Schedule and time off
**Admin → Schedule & time off**: add shifts for any team member (date, start, end, optional role and note), copy one week to the next (people on approved leave are skipped), and approve or decline time-off requests at the top of the page. Scheduling someone on approved leave is blocked. Old schedule records are deleted with the shift retention setting (default 90 days).

## Daily report, stock alerts, capacity
- **Admin → Daily report**: pick any date to see net sales, discounts, tax, refunds, average order, best sellers, sales per cashier and every cash drawer (expected, counted, variance). **Print** opens a clean page; **Download CSV** saves it for your accountant.
- **Stock alerts** (Cafe settings → Stock alerts): items with limited stock at or below the number you set appear in an amber note on the Admin dashboard. 0 turns it off.
- **Capacity from the floor plan** (Cafe settings → Reservations): when on, each time slot holds as many guests as your active tables have seats, instead of the fixed "seats per slot".

## Promos, tips, service charge, feedback, language and dark mode
- **Admin → Promos & happy hours**: discounts by weekday, time window, date range and minimum spend. The best one applies automatically at the counter (turn off in POS settings). Promos running today also show on the home page.
- **Service charge and tips** (Cafe settings → POS): a service charge percent is added after discounts and before tax; tips are optional at payment and tracked separately (they appear in the daily report and the cash drawer, not in sales).
- **Customer feedback** (Admin → Customer feedback): 1 to 5 stars and a comment from the link printed on each receipt, with averages per barista and cashier. Switch it off in Cafe settings. Old feedback is deleted after the retention period (default 365 days).
- **Language and dark mode**: customers can switch the public pages between English and Filipino (EN/FIL) and between light and dark mode (moon icon). Staff and admin pages are in English. Choices are remembered on each device.
