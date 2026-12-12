# troubleshooting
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

## Music
- **Playlist does not start**: connect Spotify, tick auto-fill, paste a playlist link, keep a staff device signed in, and look at the status line under the speaker controls (usually "No active speaker": open Spotify on the cafe device once).
- **A new request waits behind an old song**: fixed; idle speakers now start the new song directly. If it still happens, the speaker was paused mid-song (a person paused it): press play.
- **No lyrics**: not every song has lyrics; also check the CSP console reports.

## Receipts
Use Chrome/Edge, margins "None", headers/footers off, and match the paper width in Cafe settings.

## Reservations
"Closed that day": check Opening hours and Days off. Slots missing for today: they must be at least the lead time ahead.

## Help center shows nothing
The Markdown files in `docs/` must ship with the deployment. `next.config.ts` includes them via `outputFileTracingIncludes`.
