import IORedis from "ioredis";

let shared: IORedis | null | undefined;

/** Returns null when REDIS_URL is unset — callers should no-op. */
export function getRedisConnection(): IORedis | null {
  if (shared !== undefined) return shared;
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    shared = null;
    return shared;
  }
  shared = new IORedis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  });
  return shared;
}

export function isQueueEnabled(): boolean {
  return Boolean(process.env.REDIS_URL?.trim());
}

/** Test helper — clear cached connection. */
export function resetRedisConnectionForTests() {
  shared = undefined;
}
