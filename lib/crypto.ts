// lib/crypto.ts
import crypto from "node:crypto";

const PREFIX = "enc:v1:";

function key(): Buffer {
  const raw = process.env.TOKEN_ENCRYPTION_KEY;
  if (raw) {
    const b = Buffer.from(raw, "base64");
    return b.length === 32 ? b : crypto.createHash("sha256").update(raw).digest();
  }
  // Fallback so existing installs keep working: derive a key from the service account key.
  const fallback = process.env.FIREBASE_PRIVATE_KEY;
  if (!fallback) throw new Error("Set TOKEN_ENCRYPTION_KEY to store secrets safely");
  return crypto.createHash("sha256").update(`cafe-secrets:${fallback}`).digest();
}

export const isEncrypted = (value: string) => value.startsWith(PREFIX);

/** AES-256-GCM. The output carries its own random IV and auth tag. */
export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `${PREFIX}${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${data.toString("base64")}`;
}

/** Decrypts values made by encrypt(). Plain legacy values are returned unchanged. */
export function decrypt(value: string): string {
  if (!isEncrypted(value)) return value;
  const [iv, tag, data] = value.slice(PREFIX.length).split(":");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}
