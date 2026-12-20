import { describe, expect, it, vi } from "vitest";

vi.mock("@docbook/database", () => ({
  prisma: {
    appointment: {
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
  },
}));

vi.mock("@docbook/business-logic", () => ({
  expireStaleHolds: vi.fn(async () => 3),
  expireInstantConsults: vi.fn(async () => ({ expired: 1, released: 0 })),
  releaseStaleOffers: vi.fn(async () => ({ coupons: 1, credits: 0 })),
  expireCredits: vi.fn(async () => ({ lots: 0, paise: 0 })),
  sweepReferralRewards: vi.fn(async () => 0),
  releaseStaleLabBookings: vi.fn(async () => ({ released: 2 })),
  getReachStore: vi.fn(() => ({ kind: "memory" })),
  flushListingEvents: vi.fn(async () => ({ rows: 4, completed: 1 })),
  completeFinishedCampaigns: vi.fn(async () => 0),
  releaseStaleReachCheckouts: vi.fn(async () => ({ cancelled: 0 })),
}));

import { prisma } from "@docbook/database";
import { expireStaleHolds } from "@docbook/business-logic";
import { processHoldExpiryJob } from "./hold-expiry";

describe("hold-expiry processor", () => {
  it("expires one appointment by id", async () => {
    const result = await processHoldExpiryJob({
      data: { type: "expire-one", appointmentId: "appt_1" },
    } as never);
    expect(result).toEqual({ expired: 1, mode: "one" });
    expect(prisma.appointment.updateMany).toHaveBeenCalled();
  });

  it("runs global sweep", async () => {
    const result = await processHoldExpiryJob({
      data: { type: "sweep" },
    } as never);
    expect(result).toEqual({
      expired: 3,
      instant: { expired: 1, released: 0 },
      offers: { coupons: 1, credits: 0 },
      credits: { lots: 0, paise: 0 },
      referrals: 0,
      labs: { released: 2 },
      reach: { rows: 4, completed: 1 },
      reachExpired: null,
      reachCheckouts: { cancelled: 0 },
      mode: "sweep",
    });
    expect(expireStaleHolds).toHaveBeenCalled();
  });
});
