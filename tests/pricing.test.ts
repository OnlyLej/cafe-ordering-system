import { describe, expect, it } from "vitest";
import { priceOrder } from "@/lib/pricing";

const lines = [{ price: 120, quantity: 2 }, { price: 85.5, quantity: 1 }];

describe("priceOrder", () => {
  it("adds up the subtotal with no extras", () => { expect(priceOrder(lines)).toEqual({ subtotal: 325.5, discount: 0, service: 0, tax: 0, total: 325.5 }); });
  it("takes a percent discount before tax", () => {
    expect(priceOrder(lines, { discount: { type: "percent", value: 10 }, taxPercent: 12 })).toEqual({ subtotal: 325.5, discount: 32.55, service: 0, tax: 35.15, total: 328.1 });
  });
  it("never discounts more than the subtotal", () => { expect(priceOrder(lines, { discount: { type: "amount", value: 9999 } }).total).toBe(0); });
  it("respects the maximum discount percent", () => { expect(priceOrder(lines, { discount: { type: "percent", value: 80 }, maxDiscountPercent: 20 }).discount).toBe(65.1); });
  it("ignores a zero discount", () => { expect(priceOrder(lines, { discount: { type: "amount", value: 0 } }).discount).toBe(0); });
  it("adds a service charge after the discount, and taxes it", () => {
    expect(priceOrder([{ price: 100, quantity: 1 }], { servicePercent: 10, taxPercent: 12, discount: { type: "percent", value: 20 } })).toEqual({ subtotal: 100, discount: 20, service: 8, tax: 10.56, total: 98.56 });
  });
});
