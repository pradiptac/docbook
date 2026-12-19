import type { Job } from "bullmq";
import { prisma } from "@docbook/database";
import { expireInstantConsults, expireStaleHolds } from "@docbook/business-logic";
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
  return { expired, instant, mode: "sweep" as const };
}
