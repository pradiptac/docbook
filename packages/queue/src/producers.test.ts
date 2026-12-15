import { afterEach, describe, expect, it, vi } from "vitest";
import { resetRedisConnectionForTests } from "./connection";
import {
  enqueueEmailRetry,
  enqueueHoldExpiry,
  resetQueuesForTests,
} from "./producers";

afterEach(() => {
  delete process.env.REDIS_URL;
  resetQueuesForTests();
  resetRedisConnectionForTests();
  vi.restoreAllMocks();
});

describe("queue producers", () => {
  it("no-ops when REDIS_URL is unset", async () => {
    expect(await enqueueHoldExpiry("appt_1", 1000)).toBe(false);
    expect(
      await enqueueEmailRetry({
        kind: "confirmed",
        appointmentId: "appt_1",
      }),
    ).toBe(false);
  });
});
