import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@docbook/database";

/** One-time codes that move an app session into the in-app browser. */
export const WEB_HANDOFF_TTL_MS = 60_000;
const PREFIX = "web-handoff:";

const hash = (code: string) => createHash("sha256").update(code).digest("base64url");

/** Stores the session token under the hash of a fresh random code; returns the code. */
export async function createWebHandoff(db: PrismaClient, sessionToken: string, now = new Date()) {
  const code = randomBytes(32).toString("base64url");
  await db.verification.create({
    data: {
      id: `wh_${randomBytes(12).toString("hex")}`,
      identifier: `${PREFIX}${hash(code)}`,
      value: sessionToken,
      expiresAt: new Date(now.getTime() + WEB_HANDOFF_TTL_MS),
    },
  });
  return code;
}

/**
 * Uses a code once: deletes it and returns the session token, or null when
 * the code is unknown, expired or already used (a lost race counts as used).
 */
export async function redeemWebHandoff(db: PrismaClient, code: string, now = new Date()) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(code)) return null;
  const identifier = `${PREFIX}${hash(code)}`;
  const row = await db.verification.findFirst({ where: { identifier } });
  if (!row) return null;
  const { count } = await db.verification.deleteMany({ where: { id: row.id } });
  if (count !== 1 || row.expiresAt <= now) return null;
  // Tidy up other lapsed handoff codes now and then.
  await db.verification
    .deleteMany({ where: { identifier: { startsWith: PREFIX }, expiresAt: { lt: now } } })
    .catch(() => undefined);
  return row.value;
}

/** The app's own web screen: an Android WebView, or an iOS one (no "Safari/" in its name). */
export function isAppWebView(userAgent: string | null): boolean {
  if (!userAgent) return false;
  return /; wv\)/.test(userAgent) || (/\((iPhone|iPad|iPod)/.test(userAgent) && !/Safari\//.test(userAgent));
}
