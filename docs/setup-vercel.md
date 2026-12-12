# Vercel deployment

## Purpose
Deploy the Next.js app with production Firebase settings.

## Prerequisites
A Git repository, Vercel account, Firebase project, and production domain if desired.

## Steps
1. Push this repository to GitHub/GitLab/Bitbucket.
2. In Vercel, select **Add New → Project**, import the repository, and keep Framework Preset **Next.js**.
3. Set Node.js version to 20 or newer under **Settings → General**.
4. Add the five `NEXT_PUBLIC_FIREBASE_*` variables for **Preview** and **Production**.
5. Add server-only `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` for **Preview** and **Production**. Never prefix these with `NEXT_PUBLIC_`.
6. Set `NEXT_PUBLIC_APP_URL` to the exact environment URL and add `NEXT_PUBLIC_TURNSTILE_SITE_KEY` plus server-only `TURNSTILE_SECRET_KEY`. Preview can use the Vercel preview URL; production uses the final HTTPS domain.
7. Add optional Upstash and music variables only when those integrations are configured.
8. Deploy. Test `/api/v1/health`, `/api/v1/menu`, `/api/v1/docs`, Google sign-in, guest reservation, staff code lookup, and cash payment in that order.
9. In Firebase Auth, add the final Vercel and custom-domain hostnames to Authorized domains.
10. Configure a custom domain in Vercel → Settings → Domains, then update `NEXT_PUBLIC_APP_URL` and redeploy.

## Preview versus production
Use a separate Firebase project for Preview whenever possible. If you share a project, never run `npm run seed` against production without checking the target project ID first.

## ISR and menu publishing
The publish handler calls `revalidatePath('/menu')`; after publishing, reload the public menu. For a more advanced deployment, add a Vercel revalidation secret and call a dedicated webhook after imports.

## Expected result
Vercel serves the website, route handlers run server-side, and Firebase credentials never appear in browser JavaScript.

## Troubleshooting
- Build fails with missing Firebase values: add variables to the correct environment and redeploy; variables are captured at build time.
- Runtime Admin SDK failure: inspect Vercel Function Logs and check escaped private-key newlines.
- Google login fails only in production: add the exact production hostname to Firebase Authorized domains.
- Menu appears stale: confirm the publish route returned 200 and check the deployment points to the intended Firebase project.

## Cron and secrets
Add `CRON_SECRET` (any long random string) to the Vercel environment variables. `vercel.json` already schedules the daily cleanup. Hobby plans allow daily crons only; use an external pinger for the 1-minute music tick (see the Runbook).
