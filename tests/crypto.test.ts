// tests/crypto.test.ts
import { beforeAll, describe, expect, it } from "vitest";

beforeAll(() => { process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64"); });

describe("token encryption", () => {
  it("round-trips a secret and never stores it in the clear", async () => {
    const { decrypt, encrypt, isEncrypted } = await import("@/lib/crypto");
    const sealed = encrypt("refresh-token-123");
    expect(isEncrypted(sealed)).toBe(true);
    expect(sealed).not.toContain("refresh-token-123");
    expect(decrypt(sealed)).toBe("refresh-token-123");
  });
  it("uses a fresh IV every time", async () => {
    const { encrypt } = await import("@/lib/crypto");
    expect(encrypt("same")).not.toBe(encrypt("same"));
  });
  it("rejects tampered data", async () => {
    const { decrypt, encrypt } = await import("@/lib/crypto");
    const sealed = encrypt("secret");
    const broken = sealed.slice(0, -4) + (sealed.endsWith("AAAA") ? "BBBB" : "AAAA");
    expect(() => decrypt(broken)).toThrow();
  });
  it("passes legacy plain values through so existing connections keep working", async () => {
    const { decrypt } = await import("@/lib/crypto");
    expect(decrypt("plain-old-token")).toBe("plain-old-token");
  });
});
