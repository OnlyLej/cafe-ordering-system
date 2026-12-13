// lib/validation.ts
import { z } from "zod";
export const categorySchema = z.object({ name: z.string().min(1).max(80), order: z.number().int().default(0), visible: z.boolean().default(true), icon: z.string().max(20).optional(), coverImage: z.string().url().optional(), schedule: z.object({ start: z.string(), end: z.string() }).optional() });
/** A photo uploaded through the menu manager, or an https link. Never a data URL, script or file path. */
const imageRef = z.string().max(500).refine(v => /^\/api\/v1\/menu\/images\/[A-Za-z0-9]{10,40}$/.test(v) || /^https:\/\/\S+$/.test(v), "Use an uploaded photo or an https link");
export const itemSchema = z.object({ categoryId: z.string().min(1), name: z.string().min(1).max(120), description: z.string().max(1000).default(""), price: z.number().nonnegative(), imageUrl: z.union([imageRef, z.literal("").transform(() => undefined), z.null()]).optional(), tags: z.array(z.string()).default([]), allergens: z.array(z.string()).default([]), prepTime: z.number().int().nonnegative().default(5), available: z.boolean().default(true), visible: z.boolean().default(true), featured: z.boolean().default(false), order: z.number().int().default(0), optionGroupIds: z.array(z.string()).default([]), stock: z.number().int().nonnegative().nullable().optional() });
export const orderSchema = z.object({ source: z.enum(["reservation", "walkin"]), reservationId: z.string().optional(), uid: z.string().optional(), items: z.array(z.object({ name: z.string(), price: z.number().nonnegative(), quantity: z.number().int().positive(), options: z.array(z.string()).optional() })).min(1) });

/** A pre-order line: which item, how many, and the chosen option labels. */
export const preOrderLineSchema = z.object({ itemId: z.string().min(1), quantity: z.number().int().min(1).max(50), options: z.array(z.string()).default([]) });
export const reservationSchema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/), partySize: z.coerce.number().int().min(1).max(100), name: z.string().min(2).max(80), phone: z.string().min(7).max(30), notes: z.string().max(500).optional(), preOrderItems: z.array(preOrderLineSchema).optional() });

/** One track request. Auto-queue is the default; a track waits for staff only when moderation is manual. */
export const songRequestSchema = z.object({ orderId: z.string().min(1), trackId: z.string().min(1), title: z.string().min(1).max(200), artist: z.string().max(200).optional(), albumArt: z.string().url().optional(), durationMs: z.number().int().nonnegative().optional(), provider: z.enum(["deezer", "spotify", "youtube"]).default("spotify"), previewUrl: z.string().url().optional(), explicit: z.boolean().optional() });

/** Room playback settings. `moderationMode` defaults to "auto" so a request joins the queue immediately. */
export const songSettingsSchema = z.object({ provider: z.enum(["deezer", "spotify", "youtube"]).default("spotify"), playbackMode: z.enum(["MANUAL", "AUTO"]).default("AUTO"), moderationMode: z.enum(["auto", "manual"]).default("auto"), limits: z.object({ maxRequestsPerOrder: z.number().int().min(1).max(20).default(5), maxSongLengthMs: z.number().int().nonnegative().default(420000) }).default({ maxRequestsPerOrder: 5, maxSongLengthMs: 420000 }), blocklist: z.array(z.string()).default([]), autoFill: z.boolean().default(false), autoFillPlaylist: z.string().max(200).default("") });

export const itemPatchSchema = itemSchema.partial();
export const categoryPatchSchema = categorySchema.partial();
export const songStatusSchema = z.object({ status: z.enum(["approved", "rejected", "autoqueued", "played", "cancelled"]) });

export const programSchema = z.object({
  enabled: z.boolean(), pesosPerPoint: z.number().min(1).max(10000), minSpend: z.number().min(0).max(100000), rounding: z.enum(["floor", "round"]),
  bonusDays: z.array(z.number().int().min(0).max(6)).max(7), bonusMultiplier: z.number().min(1).max(10), maxPointsPerOrder: z.number().int().min(0).max(100000), welcomeBonus: z.number().int().min(0).max(10000),
});
export const rewardSchema = z.object({ name: z.string().trim().min(1).max(80), points: z.number().int().min(1).max(1_000_000), active: z.boolean().default(true) });
export const adjustSchema = z.object({ memberCode: z.string().min(6).max(12), points: z.number().int().refine(n => n !== 0 && Math.abs(n) <= 100_000, "Enter a non-zero number up to 100,000"), reason: z.string().trim().min(3).max(120) });
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");
export const generalSettingsSchema = z.object({
  cafeName: z.string().trim().min(1).max(60),
  tagline: z.string().trim().max(120).default(""),
  address: z.string().trim().max(160).default(""),
  phone: z.string().trim().max(40).default(""),
  announcement: z.object({ enabled: z.boolean(), text: z.string().trim().max(200) }),
  hours: z.array(z.object({ open: z.boolean(), from: hhmm, to: hhmm }).refine(d => !d.open || d.to > d.from, "Closing time must be after opening time")).length(7),
  daysOff: z.array(z.object({ id: z.string().max(40).optional(), date: ymd, endDate: ymd.optional(), reason: z.string().trim().max(80).optional() })).max(200),
  reservationsOpen: z.boolean(), seatsPerSlot: z.number().int().min(1).max(500), minLeadMinutes: z.number().int().min(0).max(1440),
  maxAdvanceDays: z.number().int().min(1).max(365), maxPartySize: z.number().int().min(1).max(100),
  slotIntervalMinutes: z.union([z.literal(15), z.literal(30), z.literal(60)]), lastSeatingMinutes: z.number().int().min(0).max(240), preOrders: z.boolean(), seatsFromTables: z.boolean(), lowStockThreshold: z.number().int().min(0).max(1000),
  features: z.object({ feedback: z.boolean(), songs: z.boolean(), lyrics: z.boolean(), explicitSongs: z.boolean(), showRequesterNames: z.boolean(), waitlist: z.boolean(), tableMap: z.boolean(), explicitApproval: z.boolean() }),
  pos: z.object({
    taxPercent: z.number().min(0).max(50), discounts: z.boolean(), maxDiscountPercent: z.number().int().min(1).max(100), orderNotes: z.boolean(), voidReasonRequired: z.boolean(),
    autoPrintReceipt: z.boolean(), receiptPaperMm: z.union([z.literal(58), z.literal(80)]), receiptHeader: z.string().trim().max(120), receiptFooter: z.string().trim().max(160),
    receiptShowPoints: z.boolean(), receiptShowAddress: z.boolean(), staffCanRefund: z.boolean(), serviceChargePercent: z.number().min(0).max(30), tips: z.boolean(), autoPromos: z.boolean(), requireShift: z.boolean(), receiptShowStaff: z.boolean(), receiptPrinter: z.enum(["thermal", "a4"]),
  }),
  retention: z.object({ reservationDays: z.number().int().min(0).max(3650), orderCompactDays: z.number().int().min(0).max(3650), orderDeleteDays: z.number().int().min(0).max(3650), songStaleHours: z.number().int().min(1).max(720), shiftDays: z.number().int().min(7).max(3650), feedbackDays: z.number().int().min(30).max(3650) }),
  customerScreen: z.object({ showNowPlaying: z.boolean(), showItemCount: z.boolean(), scale: z.enum(["normal", "large"]) }),
});
export const teamSchema = z.object({ email: z.string().trim().toLowerCase().email().max(200), role: z.enum(["staff", "customer"]) });
export const memberLinkSchema = z.object({ memberCode: z.string().max(12).nullable() });

/** A counter discount: a percent of the order or a fixed peso amount, with a short reason for the record. */
export const discountSchema = z.object({ type: z.enum(["percent", "amount"]), value: z.number().positive().max(1_000_000), reason: z.string().trim().max(80).optional() });
