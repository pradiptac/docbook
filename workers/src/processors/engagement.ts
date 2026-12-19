import type { Job } from "bullmq";
import { prisma } from "@docbook/database";
import { runEngagementSweep } from "@docbook/business-logic";
import type { EngagementJob } from "@docbook/queue";

/** Reminders, follow-up nudges and other periodic engagement steps. */
export async function processEngagementJob(_job: Job<EngagementJob>) {
  return runEngagementSweep(prisma);
}
