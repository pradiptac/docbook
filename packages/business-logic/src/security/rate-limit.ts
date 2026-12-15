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

/** Redis INCR/PEXPIRE when REDIS_URL is set; otherwise in-process memory. */
export async function takeRateLimitAsync(
  key: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; remaining: number; retryAfterMs: number }> {
  const redis = getRedisConnection();
  if (!redis) return takeRateLimitMemory(key, limit, windowMs);

  const redisKey = `rl:${key}`;
  try {
    const count = await redis.incr(redisKey);
    if (count === 1) {
      await redis.pexpire(redisKey, windowMs);
    }
    const ttl = await redis.pttl(redisKey);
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
    return takeRateLimitMemory(key, limit, windowMs);
  }
}

/** Test helper */
export function resetRateLimits(): void {
  buckets.clear();
}
