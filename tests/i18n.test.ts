import { describe, expect, it } from "vitest";
import { DICT, translate } from "@/lib/i18n";

describe("i18n", () => {
  it("every English key has a Filipino translation and nothing is blank", () => {
    for (const k of Object.keys(DICT.en)) { expect(DICT.fil[k as keyof typeof DICT.en], k).toBeTruthy(); }
    expect(Object.keys(DICT.fil).length).toBe(Object.keys(DICT.en).length);
  });
  it("keeps the same {placeholders} in both languages", () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const k of Object.keys(DICT.en)) expect(ph(DICT.fil[k as keyof typeof DICT.en]), k).toBe(ph(DICT.en[k as keyof typeof DICT.en]));
  });
  it("fills in variables", () => { expect(translate("fil", "wait.aheadN", { n: 3 })).toBe("May 3 grupo bago sa iyo."); });
});
