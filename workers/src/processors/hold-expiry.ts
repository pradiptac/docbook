import type { Job } from "bullmq";
import { prisma } from "@docbook/database";
import {
  expireCredits,
  expireInstantConsults,
  expireStaleHolds,
  releaseStaleOffers,
  sweepReferralRewards,
} from "@docbook/business-logic";
import type { HoldExpiryJob } from "@docbook/queue";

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
  const offers = await releaseStaleOffers(prisma).catch(() => null);
  const credits = await expireCredits(prisma).catch(() => null);
  const referrals = await sweepReferralRewards(prisma).catch(() => null);
  return { expired, instant, offers, credits, referrals, mode: "sweep" as const };
}
