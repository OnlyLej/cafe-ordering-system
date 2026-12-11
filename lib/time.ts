/** The cafe runs on Manila time (UTC+8) regardless of where the server or the guest's device is. */
export const CAFE_OFFSET = "+08:00";
const MANILA_MS = 8 * 3600_000;

/** Shifts "now" so that the UTC getters read Manila wall-clock time. */
export function manilaNow(at = Date.now()) { return new Date(at + MANILA_MS); }
export function todayManila() { return manilaNow().toISOString().slice(0, 10); }
export function manilaMinutesNow() { const d = manilaNow(); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
export function slotInstant(date: string, time: string) { return new Date(`${date}T${time}:00${CAFE_OFFSET}`); }
export const toMinutes = (time: string) => { const [h, m] = time.split(":").map(Number); return h * 60 + (m || 0); };
