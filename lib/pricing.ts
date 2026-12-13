// lib/pricing.ts
export type Discount = { type: "percent" | "amount"; value: number; reason?: string; promoId?: string };
export type Totals = { subtotal: number; discount: number; service: number; tax: number; total: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Prices an order: discount comes off first, then the service charge is added on what is left, then tax is added
 * on (discounted subtotal + service charge). A discount can never exceed the subtotal, nor `maxDiscountPercent` of it.
 */
export function priceOrder(lines: { price: number; quantity: number }[], opts: { taxPercent?: number; servicePercent?: number; discount?: Discount | null; maxDiscountPercent?: number } = {}): Totals {
  const subtotal = round2(lines.reduce((s, l) => s + l.price * l.quantity, 0));
  let discount = 0;
  if (opts.discount && opts.discount.value > 0) {
    discount = opts.discount.type === "percent" ? subtotal * Math.min(100, opts.discount.value) / 100 : opts.discount.value;
    discount = Math.min(discount, subtotal, subtotal * (opts.maxDiscountPercent ?? 100) / 100);
  }
  discount = round2(discount);
  const net = round2(subtotal - discount);
  const service = round2(net * (opts.servicePercent ?? 0) / 100);
  const tax = round2((net + service) * (opts.taxPercent ?? 0) / 100);
  return { subtotal, discount, service, tax, total: round2(net + service + tax) };
}
