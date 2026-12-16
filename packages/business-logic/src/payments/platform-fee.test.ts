import { afterEach, describe, expect, it } from "vitest";
import { computePlatformFeePaise, splitAppointmentAmount } from "./platform-fee";

describe("platform fee", () => {
  afterEach(() => {
    delete process.env.PLATFORM_FEE_BPS;
  });

  it("defaults to zero", () => {
    expect(computePlatformFeePaise(10_000)).toBe(0);
  });

  it("applies bps on top of doctor fee", () => {
    process.env.PLATFORM_FEE_BPS = "500";
    const split = splitAppointmentAmount(10_000);
    expect(split.platformFeePaise).toBe(500);
    expect(split.doctorPaise).toBe(10_000);
    expect(split.totalPaise).toBe(10_500);
  });
});
