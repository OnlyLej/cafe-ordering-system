// lib/member-code.ts
/** Same look-alike-free alphabet as reservation codes: no 0/O, 1/I/L. */
export const MEMBER_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const MEMBER_CODE_LENGTH = 6;

export const normalizeMemberCode = (input: string) => input.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, MEMBER_CODE_LENGTH);
export const isMemberCode = (code: string) => code.length === MEMBER_CODE_LENGTH && [...code].every(ch => MEMBER_CHARS.includes(ch));
/** "K7T4QD" is shown as "K7T 4QD" so it is easy to read out loud. */
export const formatMemberCode = (code: string) => code.length === MEMBER_CODE_LENGTH ? `${code.slice(0, 3)} ${code.slice(3)}` : code;

/** "Maria Santos" becomes "Maria S." so staff can confirm who it is without seeing a full name. */
export function shortName(name?: string | null) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Member";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
