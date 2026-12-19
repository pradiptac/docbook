import { createHmac, timingSafeEqual } from "node:crypto";

// ── Preview links ───────────────────────────────────────────────────────

const PREVIEW_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** Shareable read-only link token for a page draft (7 days). */
export function createPreviewToken(slug: string, secret: string, now = Date.now()): string {
  const exp = now + PREVIEW_TTL_MS;
  const payload = `${slug}.${exp}`;
  return `${exp}.${sign(payload, secret)}`;
}

export function verifyPreviewToken(slug: string, token: string, secret: string, now = Date.now()): boolean {
  const [expRaw, sig] = token.split(".");
  const exp = Number(expRaw);
  if (!sig || !Number.isFinite(exp) || exp < now) return false;
  const expected = Buffer.from(sign(`${slug}.${exp}`, secret));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
