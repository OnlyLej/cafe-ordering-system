# Song moderation guide

## How requests flow
1. A signed-in guest searches and presses **Add** (a short captcha pop-up appears only then, if Turnstile is configured).
2. **Auto-play mode**: the song is sent to the speaker. If the speaker was idle (nothing playing, or parked on a finished song) it starts immediately; otherwise it joins the Spotify queue.
3. **Approve first mode**: it waits under *Waiting for approval* until staff approve it.
4. When the song finishes, its record is **deleted** from the database.

## Explicit songs
The owner can allow explicit songs but require approval first (Cafe settings → Music). Those requests never play automatically: they appear under **Waiting for approval** on the Admin page. Approve to play or queue it, or reject to delete it. The guest sees "Staff will approve it shortly".

## Staff tools
- Speaker controls (previous / play-pause / skip / volume) on **Songs** and **Admin**.
- **Remove** any queued song. Guests can remove their own.
- Owner: moderation mode, songs per person, blocklist, auto-fill playlist, and the master **Song requests** switch (Cafe settings → Music) plus lyrics, explicit songs and requester-name toggles.

## Keeping music going
When the speaker goes idle the site starts the next request, or the auto-fill playlist. This is triggered by any open Songs page, any signed-in staff device (every 30 s) and, optionally, an external pinger (see the Runbook). If it does not start, the status line under the speaker controls shows why (most often "No active speaker").

## Lyrics
Animated word-by-word lyrics come from the open-source `<am-lyrics>` component and appear under the now-playing card. Availability depends on the song.
