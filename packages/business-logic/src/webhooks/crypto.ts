import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";

const SECRET_PREFIX_LEN = 12;

function keyFromRaw(raw: string): Buffer {
  return createHash("sha256").update(raw).digest();
}

function encryptionKey(): Buffer {
  const raw =
    process.env.DOCBOOK_DATA_KEY?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    "";
  if (!raw) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "DOCBOOK_DATA_KEY or BETTER_AUTH_SECRET is required to encrypt webhook secrets in production.",
      );
    }
    return createHash("sha256").update("docbook-dev-webhook-secret-key").digest();
  }
  return keyFromRaw(raw);
}

function decryptWithKey(payload: string, key: Buffer): string {
  const [ivHex, tagHex, cipherHex] = payload.split(":");
  if (!ivHex || !tagHex || !cipherHex) {
    throw new Error("Invalid encrypted webhook secret format.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex"),
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([
    decipher.update(Buffer.from(cipherHex, "hex")),
    decipher.final(),
  ]).toString("utf8");
}

/** Encrypt signing secret for DB storage (aes-256-gcm). Format: ivHex:tagHex:cipherHex */
export function encryptWebhookSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const enc = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

/**
 * Decrypt webhook secrets. Tries the primary key (DOCBOOK_DATA_KEY, else
 * BETTER_AUTH_SECRET), then falls back to BETTER_AUTH_SECRET when DATA_KEY
 * is set — so rows encrypted before DATA_KEY was configured still decrypt.
 */
export function decryptWebhookSecret(payload: string): string {
  try {
    return decryptWithKey(payload, encryptionKey());
  } catch (primaryError) {
    const dataKey = process.env.DOCBOOK_DATA_KEY?.trim();
    const authSecret = process.env.BETTER_AUTH_SECRET?.trim();
    if (dataKey && authSecret) {
      try {
        return decryptWithKey(payload, keyFromRaw(authSecret));
      } catch {
        // fall through
      }
    }
    throw primaryError instanceof Error
      ? primaryError
      : new Error("Unable to decrypt webhook secret.");
  }
}

export function mintWebhookSigningSecret(): {
  secret: string;
  secretPrefix: string;
  secretEncrypted: string;
} {
  const secret = `whsec_${randomBytes(24).toString("hex")}`;
  return {
    secret,
    secretPrefix: secret.slice(0, SECRET_PREFIX_LEN),
    secretEncrypted: encryptWebhookSecret(secret),
  };
}

export function signWebhookBody(secret: string, rawBody: string): string {
  return createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}
