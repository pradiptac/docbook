import type { Job } from "bullmq";
import { prisma } from "@docbook/database";
import { deliverWebhookOnce } from "@docbook/business-logic";
import type { WebhookDeliveryJob } from "@docbook/queue";

export async function processWebhookDeliveryJob(
  job: Job<WebhookDeliveryJob>,
): Promise<{ ok: boolean; status?: number }> {
  return deliverWebhookOnce(prisma, job.data.deliveryDbId);
}
