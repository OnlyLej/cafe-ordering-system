// lib/members.ts
import crypto from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { adminDb } from "./firebase-admin";
import { isMemberCode, MEMBER_CHARS, MEMBER_CODE_LENGTH, normalizeMemberCode, shortName } from "./member-code";

const generateMemberCode = () => Array.from({ length: MEMBER_CODE_LENGTH }, () => MEMBER_CHARS[crypto.randomInt(MEMBER_CHARS.length)]).join("");
import { normalizeProgram, type Program } from "./loyalty";
import { now } from "./server-utils";

/** The current points program, with the old `pointsPerPeso` setting as a fallback. */
export async function getProgram(): Promise<Program> {
  const [p, g] = await Promise.all([adminDb.collection("settings").doc("loyalty").get(), adminDb.collection("settings").doc("general").get()]);
  return normalizeProgram(p.data(), g.data()?.pointsPerPeso);
}

/**
 * Gives a customer their short member ID the first time it is needed. The ID is reserved in `memberCodes`
 * inside a transaction, so two people can never get the same one. New members also get the welcome bonus, if the owner set one.
 */
export async function ensureMember(uid: string, profile: { name?: string | null; email?: string | null } = {}): Promise<string> {
  const userRef = adminDb.collection("users").doc(uid);
  const existing = (await userRef.get()).data();
  if (existing?.memberCode && isMemberCode(String(existing.memberCode))) return String(existing.memberCode);

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = generateMemberCode();
    const codeRef = adminDb.collection("memberCodes").doc(code);
    const result = await adminDb.runTransaction(async tx => {
      const [u, c, p, g] = await Promise.all([tx.get(userRef), tx.get(codeRef), tx.get(adminDb.collection("settings").doc("loyalty")), tx.get(adminDb.collection("settings").doc("general"))]);
      if (u.data()?.memberCode) return String(u.data()!.memberCode); // created by a parallel request
      if (c.exists) return null; // that ID is taken, try another
      const program = normalizeProgram(p.data(), g.data()?.pointsPerPeso);
      const welcome = program.enabled ? program.welcomeBonus : 0;
      const points = Number(u.data()?.points ?? 0) + welcome;
      const profileFields: Record<string, string> = {};
      if (profile.name) profileFields.displayName = profile.name;
      if (profile.email) profileFields.email = profile.email;
      tx.set(codeRef, { uid, createdAt: now() });
      tx.set(userRef, { ...profileFields, memberCode: code, points }, { merge: true });
      if (welcome > 0) tx.set(adminDb.collection("loyaltyTransactions").doc(), { uid, type: "bonus", reason: "Welcome bonus", points: welcome, balanceAfter: points, createdAt: now() });
      return code;
    });
    if (result) return result;
  }
  throw new Error("MEMBER_CODE_FAILED");
}

export type Member = { uid: string; memberCode: string; name: string; fullName: string; points: number };

/** Finds a member from the ID a customer reads out. Returns null for unknown or malformed IDs. */
export async function findMember(input: string): Promise<Member | null> {
  const code = normalizeMemberCode(input);
  if (!isMemberCode(code)) return null;
  const mapping = (await adminDb.collection("memberCodes").doc(code).get()).data();
  if (!mapping?.uid) return null;
  const uid = String(mapping.uid);
  const user = (await adminDb.collection("users").doc(uid).get()).data();
  let fullName = typeof user?.displayName === "string" ? user.displayName : "";
  if (!fullName) { try { fullName = (await getAuth().getUser(uid)).displayName ?? ""; } catch { /* account may be gone */ } }
  return { uid, memberCode: code, name: shortName(fullName), fullName, points: Number(user?.points ?? 0) };
}
