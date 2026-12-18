import { getRedisConnection } from "@docbook/queue";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function takeRateLimitMemory(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number; retryAfterMs: number } {
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterMs: 0 };
  }

  if (current.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.max(0, current.resetAt - now),
    };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: limit - current.count,
    retryAfterMs: 0,
  };
}

/**
 * Sync in-process limit (tests / callers that cannot await).
 * Prefer `takeRateLimitAsync` in HTTP handlers so Redis is used when available.
 */
export function takeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number; retryAfterMs: number } {
  return takeRateLimitMemory(key, limit, windowMs);
}

const REDIS_TIMEOUT_MS = 250;
const REDIS_BACKOFF_MS = 10_000;
/** After a Redis failure, use the in-process limiter until this time. */
let redisDownUntil = 0;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("rate-limit: redis timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Redis INCR/PEXPIRE when REDIS_URL is set; otherwise in-process memory. */
export async function takeRateLimitAsync(
  key: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; remaining: number; retryAfterMs: number }> {
  const redis = getRedisConnection();
  if (!redis || Date.now() < redisDownUntil || redis.status === "end") {
    return takeRateLimitMemory(key, limit, windowMs);
  }

  const redisKey = `rl:${key}`;
  try {
    // One round trip; fail open to the in-process limiter if Redis is slow or
    // down so a Redis outage can never stall API traffic.
    const result = await withTimeout(
      redis.multi().incr(redisKey).pttl(redisKey).exec(),
      REDIS_TIMEOUT_MS,
    );
    const count = Number(result?.[0]?.[1]);
    let ttl = Number(result?.[1]?.[1]);
    if (!Number.isFinite(count)) throw new Error("rate-limit: bad redis reply");
    if (count === 1 || ttl < 0) {
      void redis.pexpire(redisKey, windowMs).catch(() => {});
      ttl = windowMs;
    }
    if (count > limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.max(0, ttl),
      };
    }
    return {
      allowed: true,
      remaining: Math.max(0, limit - count),
      retryAfterMs: 0,
    };
  } catch {
    redisDownUntil = Date.now() + REDIS_BACKOFF_MS;
    return takeRateLimitMemory(key, limit, windowMs);
  }
}

/** Test helper */
export function resetRateLimits(): void {
  buckets.clear();
  redisDownUntil = 0;
}
