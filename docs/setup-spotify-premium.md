# Spotify Premium setup

## Purpose
Optional auto-play integration.

## Prerequisites
Premium account, always-on logged-in Spotify Connect device, stable internet, Developer app, and verified licensing for public playback.

## Steps
1. Create a Spotify Developer app and select Web API.
2. Add exact callbacks: `http://127.0.0.1:3000/api/v1/admin/songs/spotify/callback` and `https://YOUR_DOMAIN/api/v1/admin/songs/spotify/callback`.
3. Set `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` in local and Vercel environments.
4. If in development mode, add the cafe account to User Management.
5. Connect in Admin → Songs and approve `user-read-playback-state`, `user-modify-playback-state`, and `user-read-currently-playing`.
6. Play one song on the cafe device so it becomes active, choose it, and run the Test button.
7. Switch to Spotify auto-play; failure falls back to Manual with a staff alert.

## Expected result
Approved tracks can be queued, while refresh tokens remain server-side and encrypted.

## Troubleshooting
401 means reconnect; 403 means Premium is required; 404 or no active device means wake the device and play once; redirect mismatch means the URI is not exact; 429 means back off; a silent queue means check device, volume, and sleep settings.

## Important notice
Spotify consumer and developer terms can restrict public or commercial playback. Verify licensing with the owner; Manual mode using a licensed business music source is the safe default.
