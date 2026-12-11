// tests/lyrics.test.ts
import { describe, expect, it } from "vitest";
import { cleanTitle, parseLrc } from "@/lib/lyrics";

describe("parseLrc", () => {
  it("reads timestamps into milliseconds and keeps order", () => {
    const lines = parseLrc("[00:12.50] second\n[00:01.00] first\nnot a lyric line");
    expect(lines).toEqual([{ t: 1000, text: "first" }, { t: 12500, text: "second" }]);
  });
  it("expands lines that carry several timestamps", () => {
    expect(parseLrc("[00:10.00][01:10.00] chorus").map(l => l.t)).toEqual([10000, 70000]);
  });
  it("keeps instrumental gaps as empty lines", () => {
    expect(parseLrc("[00:05.00]")).toEqual([{ t: 5000, text: "" }]);
  });
});

describe("cleanTitle", () => {
  it("drops remaster and feature tags that break lyric matching", () => {
    expect(cleanTitle("Song Name - Remastered 2011")).toBe("Song Name");
    expect(cleanTitle("Song Name (feat. Someone)")).toBe("Song Name");
    expect(cleanTitle("Plain Title")).toBe("Plain Title");
  });
});
