import { afterEach, describe, expect, it } from "vitest";
import { resetRedisConnectionForTests } from "@docbook/queue";
import { resetRateLimits, takeRateLimitAsync } from "./rate-limit";

afterEach(() => {
  resetRateLimits();
});

describe("takeRateLimitAsync (in-process)", () => {
  it("allows up to the limit, then blocks with a retry hint", async () => {
    const key = `t:${Math.random()}`;
    for (let i = 0; i < 3; i++) {
      expect((await takeRateLimitAsync(key, 3, 60_000)).allowed).toBe(true);
    }
    const blocked = await takeRateLimitAsync(key, 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });
});

describe.skipIf(!process.env.REDIS_URL)("takeRateLimitAsync (Redis)", () => {
  it("shares counts through Redis", async () => {
    resetRedisConnectionForTests();
    const key = `t:${Math.random()}`;
    const first = await takeRateLimitAsync(key, 2, 60_000);
    resetRateLimits(); // clears in-process buckets only: Redis keeps the count
    const second = await takeRateLimitAsync(key, 2, 60_000);
    const third = await takeRateLimitAsync(key, 2, 60_000);
    expect([first.allowed, second.allowed, third.allowed]).toEqual([true, true, false]);
    expect(third.retryAfterMs).toBeGreaterThan(0);
  });
});
