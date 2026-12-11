// lib/orders.ts
/** Fulfilment flow of an order. Payment is tracked separately in `paymentStatus`. */
export const OPEN_STATUSES = ["active", "preparing", "ready"] as const;
export const FINISHED_STATUSES = ["completed", "cancelled"] as const;

const NEXT: Record<string, string[]> = {
  active: ["preparing", "ready", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed", "preparing"],
};

/** Old data used "served" for finished orders. */
export const normalizeStatus = (status: string) => (status === "served" ? "completed" : status);

export function canTransition(from: string, to: string) {
  return (NEXT[normalizeStatus(from)] ?? []).includes(to);
}

export const isOpen = (status: string) => (OPEN_STATUSES as readonly string[]).includes(normalizeStatus(status));
export const shortId = (id: string) => id.slice(0, 6).toUpperCase();

export const STATUS_LABEL: Record<string, string> = { active: "Received", preparing: "Preparing", ready: "Ready", completed: "Done", cancelled: "Cancelled" };
