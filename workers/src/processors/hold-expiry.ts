import type { Job } from "bullmq";
import { prisma } from "@docbook/database";
import {
  completeFinishedCampaigns,
  expireCredits,
  flushListingEvents,
  getReachStore,
  releaseStaleLabBookings,
  releaseStaleReachCheckouts,
  expireInstantConsults,
  expireStaleHolds,
  releaseStaleOffers,
  reportError,
  sweepReferralRewards,
} from "@docbook/business-logic";
import type { HoldExpiryJob } from "@docbook/queue";

/** One step failing must not stop the others, but it shows in Admin > Errors. */
const noted = (step: string) => (error: unknown) => {
  reportError(prisma, { source: "jobs", place: `minute sweep: ${step}`, error });
  return null;
};

export async function processHoldExpiryJob(job: Job<HoldExpiryJob>) {
  const data = job.data;
  if (data.type === "expire-one") {
    const updated = await prisma.appointment.updateMany({
      where: {
        id: data.appointmentId,
        status: "HELD",
        expiresAt: { lt: new Date() },
      },
      data: { status: "EXPIRED" },
    });
    return { expired: updated.count, mode: "one" as const };
  }

  const expired = await expireStaleHolds(prisma);
  // Same one-minute sweep closes instant consults nobody accepted in time
  // (full refund + apology) and releases unpaid ones.
  const instant = await expireInstantConsults(prisma);
  // Coupons and credit held by orders that will never be paid go back;
  // expired credit is closed; late referral rewards are paid.
  const offers = await releaseStaleOffers(prisma).catch(noted("offers"));
  const credits = await expireCredits(prisma).catch(noted("credits"));
  const referrals = await sweepReferralRewards(prisma).catch(noted("referrals"));
  // Phase C: unpaid lab orders release their slot; listing reach counters are
  // folded into the database and finished campaigns stop serving.
  const labs = await releaseStaleLabBookings(prisma).catch(noted("lab bookings"));
  const reach = await flushListingEvents(prisma, getReachStore()).catch(noted("listing counts"));
  const reachExpired = reach ? null : await completeFinishedCampaigns(prisma).catch(noted("finished campaigns"));
  const reachCheckouts = await releaseStaleReachCheckouts(prisma).catch(noted("listing orders"));
  return { expired, instant, offers, credits, referrals, labs, reach, reachExpired, reachCheckouts, mode: "sweep" as const };
}
