// lib/pricing.ts
export type Discount = { type: "percent" | "amount"; value: number; reason?: string };
export type Totals = { subtotal: number; discount: number; tax: number; total: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Prices an order. Discount comes off first, then tax is added on what is left (tax is exclusive).
 * A discount can never exceed the subtotal, nor `maxDiscountPercent` of it.
 */
export function priceOrder(lines: { price: number; quantity: number }[], opts: { taxPercent?: number; discount?: Discount | null; maxDiscountPercent?: number } = {}): Totals {
  const subtotal = round2(lines.reduce((s, l) => s + l.price * l.quantity, 0));
  let discount = 0;
  if (opts.discount && opts.discount.value > 0) {
    discount = opts.discount.type === "percent" ? subtotal * Math.min(100, opts.discount.value) / 100 : opts.discount.value;
    discount = Math.min(discount, subtotal, subtotal * (opts.maxDiscountPercent ?? 100) / 100);
  }
  discount = round2(discount);
  const taxable = round2(subtotal - discount);
  const tax = round2(taxable * (opts.taxPercent ?? 0) / 100);
  return { subtotal, discount, tax, total: round2(taxable + tax) };
}
