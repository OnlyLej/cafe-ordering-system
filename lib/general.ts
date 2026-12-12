// lib/general.ts
/** Cafe-wide settings the owner can change without touching code. Stored in `settings/general`. */
export type General = {
  cafeName: string;
  announcement: { enabled: boolean; text: string };
  reservationsOpen: boolean;
  /** Seats that can be booked for the same time slot. */
  seatsPerSlot: number;
  /** A reservation must start at least this many minutes from now. */
  minLeadMinutes: number;
};

export const DEFAULT_GENERAL: General = { cafeName: "The Daily Grind", announcement: { enabled: false, text: "" }, reservationsOpen: true, seatsPerSlot: 50, minLeadMinutes: 30 };

export function normalizeGeneral(raw?: Record<string, unknown> | null): General {
  const a = (raw?.announcement ?? {}) as Record<string, unknown>;
  const int = (v: unknown, fb: number, min: number, max: number) => { const n = Number(v); return Number.isFinite(n) && v !== null && v !== "" && v !== undefined ? Math.min(max, Math.max(min, Math.round(n))) : fb; };
  return {
    cafeName: typeof raw?.cafeName === "string" && raw.cafeName.trim() ? raw.cafeName.trim().slice(0, 60) : DEFAULT_GENERAL.cafeName,
    announcement: { enabled: a.enabled === true && typeof a.text === "string" && a.text.trim().length > 0, text: typeof a.text === "string" ? a.text.trim().slice(0, 200) : "" },
    reservationsOpen: raw?.reservationsOpen !== false,
    seatsPerSlot: int(raw?.seatsPerSlot, DEFAULT_GENERAL.seatsPerSlot, 1, 500),
    minLeadMinutes: int(raw?.minLeadMinutes, DEFAULT_GENERAL.minLeadMinutes, 0, 1440),
  };
}
