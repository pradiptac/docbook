import { describe, expect, it } from "vitest";
import { EntitlementError } from "./errors";

describe("EntitlementError", () => {
  it("serializes PLAN_LIMIT_REACHED envelope", () => {
    const err = new EntitlementError({
      feature: "max_branches",
      current: 2,
      limit: 2,
      upgradeUrl: "/clinic/subscription",
    });
    expect(err.toJSON()).toEqual({
      code: "PLAN_LIMIT_REACHED",
      message: "Your current plan limit has been reached.",
      feature: "max_branches",
      current: 2,
      limit: 2,
      upgradeUrl: "/clinic/subscription",
    });
    expect(err.status).toBe(402);
  });
});
