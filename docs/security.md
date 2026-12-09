# Security

## Purpose
Protect identity, guest data, and server credentials.

## Prerequisites
Deploy rules before production.

## Steps
1. Keep all client writes denied in `firestore.rules`.
2. Verify Firebase ID tokens with `firebase-admin`.
3. Set `role` custom claims only from a trusted server or script.
4. Keep private keys, Redis tokens, and Spotify secrets in Vercel environment variables.
5. Use Upstash for shared rate limiting.
6. Do not log guest tokens, reservation codes, or payment details.

## Expected result
The browser can read only explicitly public or own-user data, and all mutations are authenticated API calls.

## Troubleshooting
If a key leaks, revoke it, rotate it, redeploy, and review audit logs.
