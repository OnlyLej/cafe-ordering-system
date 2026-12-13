// lib/general.ts
/** Cafe-wide settings the owner can change without touching code. Stored in `settings/general`. */

export type DayHours = { open: boolean; from: string; to: string };
/** Index 0 = Sunday ... 6 = Saturday (same as JavaScript's getDay). */
export type WeekHours = DayHours[];
export type DayOff = { id: string; date: string; endDate?: string; reason?: string };

export type General = {
  cafeName: string;
  tagline: string;
  address: string;
  phone: string;
  announcement: { enabled: boolean; text: string };

  hours: WeekHours;
  daysOff: DayOff[];

  reservationsOpen: boolean;
  /** Seats that can be booked for the same time slot. */
  seatsPerSlot: number;
  /** A reservation must start at least this many minutes from now. */
  minLeadMinutes: number;
  maxAdvanceDays: number;
  maxPartySize: number;
  slotIntervalMinutes: 15 | 30 | 60;
  /** The last bookable slot is this many minutes before closing. */
  lastSeatingMinutes: number;
  preOrders: boolean;
  /** Use the total seats of the active tables on the floor plan as the capacity of each time slot. */
  seatsFromTables: boolean;
  /** Menu items with this much stock or less are flagged on the dashboard. 0 turns it off. */
  lowStockThreshold: number;

  features: { feedback: boolean; songs: boolean; lyrics: boolean; explicitSongs: boolean; showRequesterNames: boolean; waitlist: boolean; tableMap: boolean;
    /** Explicit songs wait for staff approval instead of playing automatically. */
    explicitApproval: boolean };

  pos: {
    taxPercent: number;
    discounts: boolean;
    maxDiscountPercent: number;
    orderNotes: boolean;
    voidReasonRequired: boolean;
    autoPrintReceipt: boolean;
    receiptPaperMm: 58 | 80;
    receiptHeader: string;
    receiptFooter: string;
    receiptShowPoints: boolean;
    receiptShowAddress: boolean;
    /** Staff (not just the owner) may refund and edit paid orders. */
    staffCanRefund: boolean;
    /** Payments need a clocked-in shift. */
    requireShift: boolean;
    receiptShowStaff: boolean;
    /** Added to every order on top of the (discounted) subtotal. 0 = none. */
    serviceChargePercent: number;
    /** Ask for a tip when taking payment. */
    tips: boolean;
    /** Apply the best matching promo automatically when an order starts. */
    autoPromos: boolean;
    /** "thermal" = narrow roll printer; "a4" = a normal office printer (receipt printed small on top of the page). */
    receiptPrinter: "thermal" | "a4";
  };

  retention: {
    /** Reservations are deleted this many days after their date. 0 keeps them forever. */
    reservationDays: number;
    /** Orders older than this are cut down to a minimal record. 0 never compacts. */
    orderCompactDays: number;
    /** Orders older than this are deleted. 0 keeps the minimal record forever. */
    orderDeleteDays: number;
    /** Unpaid or abandoned song requests older than this many hours are removed. */
    songStaleHours: number;
    /** Shift and cash-drawer records are deleted after this many days. */
    shiftDays: number;
    /** Customer feedback is deleted after this many days. */
    feedbackDays: number;
  };

  customerScreen: { showNowPlaying: boolean; showItemCount: boolean; scale: "normal" | "large" };
};

const day = (open: boolean, from = "07:00", to = "20:00"): DayHours => ({ open, from, to });
export const DEFAULT_HOURS: WeekHours = [day(true), day(true), day(true), day(true), day(true), day(true), day(true)];

export const DEFAULT_GENERAL: General = {
  cafeName: "The Daily Grind", tagline: "Espresso, pastries, and a playlist you help choose.", address: "", phone: "",
  announcement: { enabled: false, text: "" },
  hours: DEFAULT_HOURS, daysOff: [],
  reservationsOpen: true, seatsPerSlot: 50, minLeadMinutes: 30, maxAdvanceDays: 30, maxPartySize: 20, slotIntervalMinutes: 30, lastSeatingMinutes: 30, preOrders: true, seatsFromTables: false, lowStockThreshold: 5,
  features: { feedback: true, songs: true, lyrics: true, explicitSongs: true, showRequesterNames: true, waitlist: true, tableMap: true, explicitApproval: false },
  pos: { taxPercent: 0, discounts: true, maxDiscountPercent: 100, orderNotes: true, voidReasonRequired: false, autoPrintReceipt: false, receiptPaperMm: 80, receiptHeader: "", receiptFooter: "Thank you! See you again.", receiptShowPoints: true, receiptShowAddress: true, staffCanRefund: false, requireShift: false, receiptShowStaff: true, receiptPrinter: "a4", serviceChargePercent: 0, tips: false, autoPromos: true },
  retention: { reservationDays: 7, orderCompactDays: 30, orderDeleteDays: 0, songStaleHours: 24, shiftDays: 90, feedbackDays: 365 },
  customerScreen: { showNowPlaying: true, showItemCount: true, scale: "normal" },
};

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {});
const bool = (v: unknown, fb: boolean) => (typeof v === "boolean" ? v : fb);
const str = (v: unknown, fb: string, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : fb);
const int = (v: unknown, fb: number, min: number, max: number) => { const n = Number(v); return Number.isFinite(n) && v !== null && v !== "" && v !== undefined ? Math.min(max, Math.max(min, Math.round(n))) : fb; };
const num = (v: unknown, fb: number, min: number, max: number) => { const n = Number(v); return Number.isFinite(n) && v !== null && v !== "" && v !== undefined ? Math.min(max, Math.max(min, Math.round(n * 100) / 100)) : fb; };
const pick = <T extends string | number>(v: unknown, allowed: readonly T[], fb: T): T => (allowed.includes(v as T) ? v as T : fb);
const hhmm = (v: unknown, fb: string) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fb);
const ymd = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

export function normalizeHours(raw: unknown): WeekHours {
  const list = Array.isArray(raw) ? raw : [];
  return Array.from({ length: 7 }, (_, i) => {
    const d = obj(list[i]);
    const from = hhmm(d.from, "07:00"); let to = hhmm(d.to, "20:00");
    if (to <= from) to = "20:00" > from ? "20:00" : "23:59";
    return { open: bool(d.open, true), from, to };
  });
}

export function normalizeDaysOff(raw: unknown): DayOff[] {
  if (!Array.isArray(raw)) return [];
  const out: DayOff[] = [];
  for (const r of raw.slice(0, 200)) {
    const o = obj(r);
    const date = ymd(o.date); if (!date) continue;
    let endDate = ymd(o.endDate) || undefined;
    if (endDate && endDate < date) endDate = undefined;
    out.push({ id: str(o.id, "", 40) || `${date}-${out.length}`, date, ...(endDate && endDate !== date ? { endDate } : {}), ...(str(o.reason, "", 80) ? { reason: str(o.reason, "", 80) } : {}) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function normalizeGeneral(raw?: Record<string, unknown> | null): General {
  const r = obj(raw), a = obj(r.announcement), f = obj(r.features), p = obj(r.pos), t = obj(r.retention), c = obj(r.customerScreen);
  const D = DEFAULT_GENERAL;
  return {
    cafeName: str(r.cafeName, "", 60) || D.cafeName,
    tagline: str(r.tagline, D.tagline, 120),
    address: str(r.address, D.address, 160),
    phone: str(r.phone, D.phone, 40),
    announcement: { enabled: a.enabled === true && typeof a.text === "string" && a.text.trim().length > 0, text: str(a.text, "", 200) },
    hours: normalizeHours(r.hours),
    daysOff: normalizeDaysOff(r.daysOff),
    reservationsOpen: r.reservationsOpen !== false,
    seatsPerSlot: int(r.seatsPerSlot, D.seatsPerSlot, 1, 500),
    minLeadMinutes: int(r.minLeadMinutes, D.minLeadMinutes, 0, 1440),
    maxAdvanceDays: int(r.maxAdvanceDays, D.maxAdvanceDays, 1, 365),
    maxPartySize: int(r.maxPartySize, D.maxPartySize, 1, 100),
    slotIntervalMinutes: pick(Number(r.slotIntervalMinutes), [15, 30, 60] as const, D.slotIntervalMinutes),
    lastSeatingMinutes: int(r.lastSeatingMinutes, D.lastSeatingMinutes, 0, 240),
    preOrders: bool(r.preOrders, D.preOrders),
    seatsFromTables: bool(r.seatsFromTables, D.seatsFromTables),
    lowStockThreshold: int(r.lowStockThreshold, D.lowStockThreshold, 0, 1000),
    features: {
      feedback: bool(f.feedback, D.features.feedback), songs: bool(f.songs, D.features.songs), lyrics: bool(f.lyrics, D.features.lyrics), explicitSongs: bool(f.explicitSongs, D.features.explicitSongs),
      showRequesterNames: bool(f.showRequesterNames, D.features.showRequesterNames), waitlist: bool(f.waitlist, D.features.waitlist), tableMap: bool(f.tableMap, D.features.tableMap), explicitApproval: bool(f.explicitApproval, D.features.explicitApproval),
    },
    pos: {
      taxPercent: num(p.taxPercent, D.pos.taxPercent, 0, 50), discounts: bool(p.discounts, D.pos.discounts), maxDiscountPercent: int(p.maxDiscountPercent, D.pos.maxDiscountPercent, 1, 100),
      orderNotes: bool(p.orderNotes, D.pos.orderNotes), voidReasonRequired: bool(p.voidReasonRequired, D.pos.voidReasonRequired), autoPrintReceipt: bool(p.autoPrintReceipt, D.pos.autoPrintReceipt),
      receiptPaperMm: pick(Number(p.receiptPaperMm), [58, 80] as const, D.pos.receiptPaperMm), receiptHeader: str(p.receiptHeader, D.pos.receiptHeader, 120), receiptFooter: str(p.receiptFooter, D.pos.receiptFooter, 160),
      receiptShowPoints: bool(p.receiptShowPoints, D.pos.receiptShowPoints), receiptShowAddress: bool(p.receiptShowAddress, D.pos.receiptShowAddress),
      staffCanRefund: bool(p.staffCanRefund, D.pos.staffCanRefund), requireShift: bool(p.requireShift, D.pos.requireShift), receiptShowStaff: bool(p.receiptShowStaff, D.pos.receiptShowStaff), serviceChargePercent: num(p.serviceChargePercent, D.pos.serviceChargePercent, 0, 30), tips: bool(p.tips, D.pos.tips), autoPromos: bool(p.autoPromos, D.pos.autoPromos), receiptPrinter: pick(p.receiptPrinter, ["thermal", "a4"] as const, D.pos.receiptPrinter),
    },
    retention: {
      reservationDays: int(t.reservationDays, D.retention.reservationDays, 0, 3650), orderCompactDays: int(t.orderCompactDays, D.retention.orderCompactDays, 0, 3650),
      orderDeleteDays: int(t.orderDeleteDays, D.retention.orderDeleteDays, 0, 3650), songStaleHours: int(t.songStaleHours, D.retention.songStaleHours, 1, 720), shiftDays: int(t.shiftDays, D.retention.shiftDays, 7, 3650), feedbackDays: int(t.feedbackDays, D.retention.feedbackDays, 30, 3650),
    },
    customerScreen: { showNowPlaying: bool(c.showNowPlaying, D.customerScreen.showNowPlaying), showItemCount: bool(c.showItemCount, D.customerScreen.showItemCount), scale: pick(c.scale, ["normal", "large"] as const, D.customerScreen.scale) },
  };
}

/** What every visitor may see. Nothing secret lives in settings, but there is no reason to send retention rules to the public. */
export function publicGeneral(g: General) {
  return {
    cafeName: g.cafeName, tagline: g.tagline, address: g.address, phone: g.phone,
    announcement: g.announcement.enabled ? g.announcement.text : "",
    hours: g.hours, daysOff: g.daysOff,
    reservationsOpen: g.reservationsOpen, minLeadMinutes: g.minLeadMinutes, maxAdvanceDays: g.maxAdvanceDays, maxPartySize: g.maxPartySize,
    slotIntervalMinutes: g.slotIntervalMinutes, lastSeatingMinutes: g.lastSeatingMinutes, preOrders: g.preOrders,
    features: g.features,
    pos: { taxPercent: g.pos.taxPercent, discounts: g.pos.discounts, maxDiscountPercent: g.pos.maxDiscountPercent, orderNotes: g.pos.orderNotes, voidReasonRequired: g.pos.voidReasonRequired, autoPrintReceipt: g.pos.autoPrintReceipt, receiptPaperMm: g.pos.receiptPaperMm, receiptHeader: g.pos.receiptHeader, receiptFooter: g.pos.receiptFooter, receiptShowPoints: g.pos.receiptShowPoints, receiptShowAddress: g.pos.receiptShowAddress, receiptShowStaff: g.pos.receiptShowStaff, receiptPrinter: g.pos.receiptPrinter, staffCanRefund: g.pos.staffCanRefund, serviceChargePercent: g.pos.serviceChargePercent, tips: g.pos.tips, autoPromos: g.pos.autoPromos, requireShift: g.pos.requireShift },
    customerScreen: g.customerScreen,
  };
}
export type PublicGeneral = ReturnType<typeof publicGeneral>;
