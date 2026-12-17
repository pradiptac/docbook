import { takeRateLimitAsync } from "@docbook/business-logic";

export type RateLimitOutcome = {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
  limit: number;
  resetAt: number;
};

function envInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

/** Default: 120 req / 60s per IP for general /api/v1 traffic. */
export function ipRateLimitConfig() {
  return {
    limit: envInt("API_RATE_LIMIT", 120),
    windowMs: envInt("API_RATE_WINDOW_MS", 60_000),
  };
}

/** Default: 600 req / 60s per partner API key. */
export function apiKeyRateLimitConfig() {
  return {
    limit: envInt("API_KEY_RATE_LIMIT", 600),
    windowMs: envInt("API_KEY_RATE_WINDOW_MS", 60_000),
  };
}

/**
 * Prefer X-Real-IP (set by our nginx to $remote_addr). When only
 * X-Forwarded-For is present, use the rightmost hop (closest to us) so
 * client-spoofed left-hand values cannot bypass rate limits.
 */
export function clientIpFromHeaders(headerGet: (name: string) => string | null): string {
  const realIp = headerGet("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = headerGet("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean);
    if (hops.length > 0) return hops[hops.length - 1]!;
  }

  return "local";
}

export function rateLimitHeaders(outcome: RateLimitOutcome): Record<string, string> {
  const resetSec = Math.ceil(outcome.resetAt / 1000);
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(outcome.limit),
    "X-RateLimit-Remaining": String(Math.max(0, outcome.remaining)),
    "X-RateLimit-Reset": String(resetSec),
  };
  if (!outcome.allowed) {
    headers["Retry-After"] = String(
      Math.max(1, Math.ceil(outcome.retryAfterMs / 1000)),
    );
  }
  return headers;
}

export async function takeApiRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitOutcome> {
  const now = Date.now();
  const result = await takeRateLimitAsync(key, limit, windowMs);
  return {
    ...result,
    limit,
    resetAt: result.allowed
      ? now + windowMs
      : now + Math.max(0, result.retryAfterMs),
  };
}

export function rateLimitedResponse(outcome: RateLimitOutcome): Response {
  return Response.json(
    {
      code: "RATE_LIMITED",
      message: "Too many requests. Slow down and retry.",
    },
    {
      status: 429,
      headers: {
        "cache-control": "no-store",
        ...rateLimitHeaders(outcome),
      },
    },
  );
}

/** Paths that skip IP rate limiting (health/docs/provider webhooks). */
export function shouldSkipIpRateLimit(pathname: string): boolean {
  if (pathname === "/api/v1/health") return true;
  if (pathname === "/api/v1/openapi") return true;
  if (pathname.startsWith("/api/v1/payments/razorpay/webhook")) return true;
  return false;
}
