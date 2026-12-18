import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  decryptWebhookSecret,
  encryptWebhookSecret,
  mintWebhookSigningSecret,
  signWebhookBody,
} from "./crypto";

const originalDataKey = process.env.DOCBOOK_DATA_KEY;
const originalAuthSecret = process.env.BETTER_AUTH_SECRET;

afterEach(() => {
  if (originalDataKey === undefined) delete process.env.DOCBOOK_DATA_KEY;
  else process.env.DOCBOOK_DATA_KEY = originalDataKey;
  if (originalAuthSecret === undefined) delete process.env.BETTER_AUTH_SECRET;
  else process.env.BETTER_AUTH_SECRET = originalAuthSecret;
});

function encryptWithRaw(plaintext: string, raw: string): string {
  const key = createHash("sha256").update(raw).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

describe("webhook crypto", () => {
  it("round-trips encrypted secrets", () => {
    const { secret, secretPrefix, secretEncrypted } = mintWebhookSigningSecret();
    expect(secret.startsWith("whsec_")).toBe(true);
    expect(secretPrefix).toBe(secret.slice(0, 12));
    expect(decryptWebhookSecret(secretEncrypted)).toBe(secret);
    expect(decryptWebhookSecret(encryptWebhookSecret("abc"))).toBe("abc");
  });

  it("falls back to BETTER_AUTH_SECRET when DOCBOOK_DATA_KEY is primary", () => {
    process.env.BETTER_AUTH_SECRET = "legacy-auth-secret-value";
    process.env.DOCBOOK_DATA_KEY = "new-data-key-value";
    const legacy = encryptWithRaw("whsec_legacy", "legacy-auth-secret-value");
    expect(decryptWebhookSecret(legacy)).toBe("whsec_legacy");
  });

  it("signs raw body with HMAC-SHA256 hex", () => {
    const sig = signWebhookBody("whsec_test", '{"ok":true}');
    expect(sig).toMatch(/^[a-f0-9]{64}$/);
    expect(signWebhookBody("whsec_test", '{"ok":true}')).toBe(sig);
    expect(signWebhookBody("whsec_other", '{"ok":true}')).not.toBe(sig);
  });
});
