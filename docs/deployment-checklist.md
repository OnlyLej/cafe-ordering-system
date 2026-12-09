# deployment-checklist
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
