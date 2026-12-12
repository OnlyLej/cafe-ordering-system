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
| Music | Song requests on/off, lyrics, explicit songs, requester names |
| POS & receipts | Tax %, discounts on/off and cap, kitchen notes, void reason, auto-print, paper width, receipt header/footer, address/points on receipt |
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
