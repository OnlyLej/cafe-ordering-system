// lib/loyalty.ts
/** The points program. Owners edit it in the admin panel, and the same rules run on the server and in the POS preview. */
export type Program = {
  enabled: boolean;
  /** Pesos a customer spends to earn 1 point. */
  pesosPerPoint: number;
  /** Orders below this total earn nothing. */
  minSpend: number;
  rounding: "floor" | "round";
  /** Weekdays (0 = Sunday) that earn the bonus multiplier, in cafe time. */
  bonusDays: number[];
  bonusMultiplier: number;
  /** 0 means no cap. */
  maxPointsPerOrder: number;
  /** Points a new member gets when their member ID is created. */
  welcomeBonus: number;
};

export const DEFAULT_PROGRAM: Program = { enabled: true, pesosPerPoint: 10, minSpend: 0, rounding: "floor", bonusDays: [], bonusMultiplier: 2, maxPointsPerOrder: 0, welcomeBonus: 0 };

const num = (v: unknown, fallback: number) => (v === undefined || v === null || v === "" || !Number.isFinite(Number(v)) ? fallback : Number(v));

/** Reads whatever is stored and fills gaps with safe defaults. `legacyPesos` is the old `settings/general.pointsPerPeso` value. */
export function normalizeProgram(raw?: Record<string, unknown> | null, legacyPesos?: unknown): Program {
  const days = Array.isArray(raw?.bonusDays) ? [...new Set((raw!.bonusDays as unknown[]).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
  return {
    enabled: raw?.enabled !== false,
    pesosPerPoint: Math.max(1, num(raw?.pesosPerPoint, num(legacyPesos, DEFAULT_PROGRAM.pesosPerPoint))),
    minSpend: Math.max(0, num(raw?.minSpend, 0)),
    rounding: raw?.rounding === "round" ? "round" : "floor",
    bonusDays: days,
    bonusMultiplier: Math.min(10, Math.max(1, num(raw?.bonusMultiplier, DEFAULT_PROGRAM.bonusMultiplier))),
    maxPointsPerOrder: Math.max(0, Math.floor(num(raw?.maxPointsPerOrder, 0))),
    welcomeBonus: Math.max(0, Math.floor(num(raw?.welcomeBonus, 0))),
  };
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const weekdayNames = WEEKDAYS;
/** Day of the week in the cafe's time zone, so a bonus day starts and ends at Manila midnight. */
export const manilaWeekday = (at = new Date()) => WEEKDAYS.indexOf(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", weekday: "short" }).format(at));

export const isBonusDay = (p: Program, at = new Date()) => p.bonusDays.includes(manilaWeekday(at));

export function computePoints(total: number, p: Program, at = new Date()): number {
  if (!p.enabled || !(total > 0) || total < p.minSpend) return 0;
  const raw = (total / p.pesosPerPoint) * (isBonusDay(p, at) ? p.bonusMultiplier : 1);
  let points = p.rounding === "round" ? Math.round(raw) : Math.floor(raw + 1e-9);
  if (p.maxPointsPerOrder > 0) points = Math.min(points, p.maxPointsPerOrder);
  return Math.max(0, points);
}
