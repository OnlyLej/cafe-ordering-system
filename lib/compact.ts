// lib/compact.ts
/** The fields an old order keeps. Everything else (staff ids, cash handed over, stock bookkeeping...) is dropped. */
export function compactedOrder(o: Record<string, unknown>) {
  const items = ((o.items ?? []) as { name?: string; price?: number; quantity?: number }[]).map(l => ({ name: String(l.name ?? "Item"), price: Number(l.price ?? 0), quantity: Number(l.quantity ?? 0) }));
  return { items, compacted: true };
}
