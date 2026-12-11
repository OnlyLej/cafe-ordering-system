// tests/helpers.test.ts
import { describe, expect, it } from "vitest";
import { parsePlaylistId } from "@/lib/playlist";
import { sniffImage } from "@/lib/image";
import { peso, niceTime } from "@/lib/format";
import { rateLimit } from "@/lib/rate-limit";

describe("parsePlaylistId", () => {
  const id = "37i9dQZF1DXcBWIGoYBM5M";
  it("accepts links, URIs and bare ids", () => {
    expect(parsePlaylistId(`https://open.spotify.com/playlist/${id}?si=abc`)).toBe(id);
    expect(parsePlaylistId(`spotify:playlist:${id}`)).toBe(id);
    expect(parsePlaylistId(id)).toBe(id);
  });
  it("rejects anything else", () => {
    expect(parsePlaylistId("https://example.com/playlist/x")).toBeNull();
    expect(parsePlaylistId("")).toBeNull();
    expect(parsePlaylistId("short")).toBeNull();
  });
});

describe("sniffImage", () => {
  it("recognises real images by their bytes", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]))).toBe("image/png");
    expect(sniffImage(new TextEncoder().encode("RIFF1234WEBPVP8 "))).toBe("image/webp");
  });
  it("refuses SVG and scripts disguised as images", () => {
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("<?php system($_GET['x']); ?>"))).toBeNull();
  });
});

describe("formatting", () => {
  it("formats pesos and 12-hour times", () => {
    expect(peso(1234.5)).toBe("₱1,234.50");
    expect(niceTime("13:05")).toBe("1:05 PM");
    expect(niceTime("00:30")).toBe("12:30 AM");
  });
});

describe("rateLimit (in-memory)", () => {
  it("allows up to the limit, then blocks", async () => {
    const key = `t:${Math.random()}`;
    expect(await rateLimit(key, 2, 60_000)).toBe(true);
    expect(await rateLimit(key, 2, 60_000)).toBe(true);
    expect(await rateLimit(key, 2, 60_000)).toBe(false);
  });
  it("keeps separate counters per key", async () => {
    expect(await rateLimit(`a:${Math.random()}`, 1, 60_000)).toBe(true);
    expect(await rateLimit(`b:${Math.random()}`, 1, 60_000)).toBe(true);
  });
});
