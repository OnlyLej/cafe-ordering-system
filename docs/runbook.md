# runbook
## Purpose
This guide documents the cafe ordering system for a safe, repeatable setup.

## Prerequisites
Node 20+, a Firebase project, and access to this repository. For admin actions, use an assigned Firebase custom claim.

## Steps
1. Read `README.md` and copy `.env.example` to the correct environment file.
2. Deploy `firestore.rules` and `firestore.indexes.json` before entering production data.
3. Run `npm run typecheck` and `npm run build`.
4. Test a guest reservation and an authenticated staff action in a non-production project.
5. Record the result in the deployment checklist.

## Expected result
The feature is reachable through `/api/v1`, has a consistent `{data}` or `{error:{code,message}}` response, and does not require browser Firestore writes.

## Troubleshooting
Check the server logs, Firebase authorized domains, exact environment variable names, and the returned API error code before changing code.

## Keeping music alive with nobody on the site
Staff devices signed in anywhere keep it alive. For fully unattended operation create a free job at cron-job.org that requests `GET https://YOUR-DOMAIN/api/v1/cron/tick` every minute with header `Authorization: Bearer <CRON_SECRET>`.

## Daily cleanup
`vercel.json` schedules `/api/v1/cron/cleanup` at 19:00 UTC (03:00 Manila). It also runs lazily from the staff dashboard and from **Clean up now**. Check `settings/maintenance` for the last result.

## Content-Security-Policy and lyrics
The lyrics component fetches from several lyric providers. Their hosts are in `next.config.ts` (`LYRICS_HOSTS`). Keep them when you set `CSP_ENFORCE=1`.
