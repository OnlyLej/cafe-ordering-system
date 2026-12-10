import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

/** Trims a value and peels off layers of matching wrapping quotes. */
function unquote(value: string | undefined): string {
  let out = (value ?? "").trim();
  while (out.length > 1 && (out[0] === '"' || out[0] === "'") && out[out.length - 1] === out[0]) {
    out = out.slice(1, -1).trim();
  }
  return out;
}

/**
 * Env files and dashboard UIs commonly store the service-account key as a
 * single quoted line with literal `\n` escapes. Firebase Admin hands the value
 * straight to OpenSSL, so stray quotes or escape sequences make the PEM unreadable.
 */
function normalizePrivateKey(value: string | undefined): string {
  return unquote(value)
    .replace(/\\r\\n|\\n|\\r/g, "\n")
    .replace(/\r\n?/g, "\n")
    .trim();
}

const app =
  getApps()[0] ??
  initializeApp({
    credential: cert({
      projectId: unquote(process.env.FIREBASE_PROJECT_ID),
      clientEmail: unquote(process.env.FIREBASE_CLIENT_EMAIL),
      privateKey: normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY),
    }),
  });

export const adminDb = getFirestore(app);
export default app;
