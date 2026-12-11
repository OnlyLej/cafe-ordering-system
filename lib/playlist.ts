// lib/playlist.ts
/** Accepts a Spotify playlist link, URI or bare id and returns the id, or null if it doesn't look like one. */
export function parsePlaylistId(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  const url = v.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/([A-Za-z0-9]{10,40})/);
  if (url) return url[1];
  const uri = v.match(/^spotify:playlist:([A-Za-z0-9]{10,40})$/);
  if (uri) return uri[1];
  return /^[A-Za-z0-9]{10,40}$/.test(v) ? v : null;
}
