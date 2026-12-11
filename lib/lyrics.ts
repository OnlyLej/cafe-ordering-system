// lib/lyrics.ts
export type Line = { t: number; text: string };

/** "[01:23.45] some words" becomes { t: 83450, text }. A line may carry several timestamps. */
export function parseLrc(lrc: string): Line[] {
  const out: Line[] = [];
  for (const raw of lrc.split("\n")) {
    const m = raw.match(/^((?:\[\d+:\d+(?:\.\d+)?\])+)(.*)$/);
    if (!m) continue;
    const text = m[2].trim();
    for (const tm of m[1].matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)) out.push({ t: Math.round((Number(tm[1]) * 60 + Number(tm[2])) * 1000), text });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Spotify titles often carry "- Remastered 2011" or "(feat. X)", which hurts matching. */
export const cleanTitle = (title: string) => title
  .replace(/\s*[(\[][^)\]]*(feat|with|remaster|version|edit|live|mono|stereo)[^)\]]*[)\]]/gi, "")
  .replace(/\s+-\s+.*(remaster|version|edit|live|mono|stereo).*$/i, "")
  .trim();
