import { describe, expect, it } from "vitest";
import { bestPromo, promoApplies, type Promo } from "@/lib/promos";

const base: Promo = { id: "a", name: "Monday", type: "percent", value: 20, days: [1], active: true };
describe("promos", () => {
  it("applies only on its weekdays", () => { expect(promoApplies(base, "2026-12-14", 600)).toBe(true); expect(promoApplies(base, "2026-12-15", 600)).toBe(false); });
  it("respects the time window", () => {
    const hh: Promo = { ...base, days: [], from: "14:00", to: "16:00" };
    expect(promoApplies(hh, "2026-12-14", 14 * 60)).toBe(true); expect(promoApplies(hh, "2026-12-14", 16 * 60)).toBe(false);
  });
  it("respects date range, minimum spend and the active switch", () => {
    expect(promoApplies({ ...base, days: [], endDate: "2026-12-01" }, "2026-12-14", 0)).toBe(false);
    expect(promoApplies({ ...base, days: [], minSpend: 300 }, "2026-12-14", 0, 200)).toBe(false);
    expect(promoApplies({ ...base, active: false }, "2026-12-14", 0)).toBe(false);
  });
  it("picks the biggest saving and never stacks", () => {
    const flat: Promo = { id: "b", name: "Flat", type: "amount", value: 100, days: [], active: true };
    expect(bestPromo([base, flat], "2026-12-14", 0, 300)?.id).toBe("b");
    expect(bestPromo([base, flat], "2026-12-14", 0, 1000)?.id).toBe("a");
  });
});
