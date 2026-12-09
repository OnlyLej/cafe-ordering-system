# Firebase setup

## Purpose
Create the Firebase services required by this repository.

## Prerequisites
A Google account and permission to create a Firebase project.

## Steps
1. Open Firebase Console and select **Add project**. Use a stable project ID such as `daily-grind-prod`.
2. In **Project settings → General**, click **Add app → Web**. Do not enable Firebase Hosting; Vercel hosts the Next.js app. Copy the config into `.env.local`.
3. Open **Authentication → Sign-in method → Google**, enable it, select the project support email, and save.
4. In **Authentication → Settings → Authorized domains**, add `localhost`, your Vercel domain, and your final custom domain.
5. Open **Firestore Database → Create database**. Choose production mode and the `asia-southeast1` region for Manila users. Deploy `firestore.rules` and `firestore.indexes.json` from the repository.
6. Open **Storage → Get started**, use the same region, and deploy `storage.rules`. Client writes remain denied; image writes must go through an Admin SDK upload endpoint.
7. Open **Project settings → Service accounts → Generate new private key**. Save the JSON outside the repository. Copy `project_id`, `client_email`, and `private_key` to server-only environment variables.
8. Set the first admin claim using a trusted one-off script with `firebase-admin` (never from browser code): `getAuth().setCustomUserClaims(uid, { role: 'admin' })`.
9. Sign out and sign back in so Firebase issues a token containing the new claim.
10. Run `npm run seed` against the intended project and verify `menuCategories`, `menuItems`, `optionGroups`, `rewards`, and `songSettings/default`.

## Expected result
Google users can authenticate, Firestore has deployed rules/indexes, and the seed creates the initial menu.

## Troubleshooting
- Google popup blocked: allow popups for the site or use a browser where third-party cookies are permitted.
- `auth/unauthorized-domain`: add the exact hostname, without a path, in Authorized domains.
- Admin SDK `invalid_grant`: regenerate the service-account key and verify the private-key newlines.
- Missing-index error: deploy `firestore.indexes.json` from the Firebase CLI or follow Firestore's generated link.
