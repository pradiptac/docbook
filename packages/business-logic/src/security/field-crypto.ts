import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";

/**
 * Encryption for sensitive fields stored in the database (bank account and
 * policy numbers). aes-256-gcm with a key from DOCBOOK_DATA_KEY, else
 * BETTER_AUTH_SECRET. Format: "f1:" + ivHex:tagHex:cipherHex.
 */
function fieldKey(): Buffer {
  const raw = process.env.DOCBOOK_DATA_KEY?.trim() || process.env.BETTER_AUTH_SECRET?.trim() || "";
  if (!raw) {
    if (process.env.NODE_ENV === "production") throw new Error("DOCBOOK_DATA_KEY or BETTER_AUTH_SECRET is required.");
    return createHash("sha256").update("docbook-dev-field-key").digest();
  }
  return createHash("sha256").update(`field:${raw}`).digest();
}

export function encryptField(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", fieldKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `f1:${iv.toString("hex")}:${cipher.getAuthTag().toString("hex")}:${enc.toString("hex")}`;
}

export function decryptField(payload: string): string {
  const [v, iv, tag, data] = payload.split(":");
  if (v !== "f1" || !iv || !tag || !data) throw new Error("Unknown encrypted field format.");
  const d = createDecipheriv("aes-256-gcm", fieldKey(), Buffer.from(iv, "hex"));
  d.setAuthTag(Buffer.from(tag, "hex"));
  return Buffer.concat([d.update(Buffer.from(data, "hex")), d.final()]).toString("utf8");
}

/** Last four characters, for display ("•••• 4321"). */
export function last4(value: string): string {
  return value.replace(/\s+/g, "").slice(-4);
}

/** Keyed hash for tokens stored at rest (share links, action links). */
export function hashToken(token: string): string {
  return createHmac("sha256", fieldKey()).update(token).digest("hex");
}

/** A random URL-safe token. */
export function newToken(bytes = 24): string {
  return randomBytes(bytes).toString("base64url");
}
