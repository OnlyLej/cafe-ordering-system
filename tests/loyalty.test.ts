// tests/loyalty.test.ts
import { describe, expect, it } from "vitest";
import { computePoints, DEFAULT_PROGRAM, manilaWeekday, normalizeProgram } from "@/lib/loyalty";
import { formatMemberCode, isMemberCode, normalizeMemberCode, shortName } from "@/lib/member-code";
import { DEFAULT_GENERAL, normalizeGeneral } from "@/lib/general";

// 2026-12-12 is a Saturday in Manila (noon, so no timezone edge)
const saturday = new Date("2026-12-12T04:00:00Z");
const monday = new Date("2026-12-14T04:00:00Z");

describe("computePoints", () => {
  const p = { ...DEFAULT_PROGRAM, pesosPerPoint: 10 };
  it("earns 1 point per configured pesos and rounds down by default", () => {
    expect(computePoints(255, p, monday)).toBe(25);
    expect(computePoints(9, p, monday)).toBe(0);
  });
  it("can round to the nearest point", () => { expect(computePoints(255, { ...p, rounding: "round" }, monday)).toBe(26); });
  it("pays nothing below the minimum order or when the program is off", () => {
    expect(computePoints(80, { ...p, minSpend: 100 }, monday)).toBe(0);
    expect(computePoints(500, { ...p, enabled: false }, monday)).toBe(0);
  });
  it("applies the bonus multiplier only on bonus days (cafe time)", () => {
    const bonus = { ...p, bonusDays: [6], bonusMultiplier: 2 };
    expect(manilaWeekday(saturday)).toBe(6);
    expect(computePoints(100, bonus, saturday)).toBe(20);
    expect(computePoints(100, bonus, monday)).toBe(10);
  });
  it("respects the per-order cap", () => { expect(computePoints(10_000, { ...p, maxPointsPerOrder: 50 }, monday)).toBe(50); });
  it("never returns a negative or NaN result", () => {
    expect(computePoints(-5, p)).toBe(0);
    expect(computePoints(Number.NaN, p)).toBe(0);
  });
});

describe("normalizeProgram", () => {
  it("falls back to the old pointsPerPeso setting", () => { expect(normalizeProgram(undefined, 25).pesosPerPoint).toBe(25); });
  it("clamps bad values to safe ones", () => {
    const n = normalizeProgram({ pesosPerPoint: 0, bonusMultiplier: 99, bonusDays: [1, 1, 9, "x", 3], welcomeBonus: -5, rounding: "banana" });
    expect(n).toMatchObject({ pesosPerPoint: 1, bonusMultiplier: 10, bonusDays: [1, 3], welcomeBonus: 0, rounding: "floor" });
  });
});

describe("member codes", () => {
  it("cleans what staff type", () => { expect(normalizeMemberCode(" k7t-4qd9 ")).toBe("K7T4QD"); });
  it("accepts only the safe alphabet and the right length", () => {
    expect(isMemberCode("K7T4QD")).toBe(true);
    expect(isMemberCode("K7T40D")).toBe(false); // zero looks like O
    expect(isMemberCode("K7T4Q")).toBe(false);
  });
  it("formats for reading aloud", () => { expect(formatMemberCode("K7T4QD")).toBe("K7T 4QD"); });
  it("shows only a short name", () => {
    expect(shortName("Maria Santos")).toBe("Maria S.");
    expect(shortName("Maria Luisa Dela Cruz")).toBe("Maria C.");
    expect(shortName("Cher")).toBe("Cher");
    expect(shortName("")).toBe("Member");
  });
});

describe("normalizeGeneral", () => {
  it("fills defaults and clamps numbers", () => {
    expect(normalizeGeneral(undefined)).toEqual(DEFAULT_GENERAL);
    expect(normalizeGeneral({ seatsPerSlot: 9999, minLeadMinutes: -5 })).toMatchObject({ seatsPerSlot: 500, minLeadMinutes: 0 });
  });
  it("only shows the banner when it is on and has text", () => {
    expect(normalizeGeneral({ announcement: { enabled: true, text: "  " } }).announcement.enabled).toBe(false);
    expect(normalizeGeneral({ announcement: { enabled: true, text: "Closed Sunday" } }).announcement).toEqual({ enabled: true, text: "Closed Sunday" });
  });
  it("keeps reservations open unless the owner turned them off", () => { expect(normalizeGeneral({ reservationsOpen: false }).reservationsOpen).toBe(false); });
});
