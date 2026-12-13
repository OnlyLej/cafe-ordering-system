// lib/staff.ts
/** The name shown next to a staff member's work (orders, shifts, receipts). */
export function staffName(user: { name?: unknown; email?: unknown; uid?: string }) {
  const n = typeof user.name === "string" && user.name.trim() ? user.name.trim() : typeof user.email === "string" ? user.email.split("@")[0] : "";
  return (n || "Staff").slice(0, 40);
}
