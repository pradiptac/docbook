import { Worker } from "bullmq";
import {
  QUEUE_EMAIL_RETRY,
  QUEUE_ENGAGEMENT,
  QUEUE_HOLD_EXPIRY,
  QUEUE_WEBHOOK_DELIVERY,
  ensureEngagementSweep,
  ensureHoldExpirySweep,
  getRedisConnection,
  isQueueEnabled,
  type EmailRetryJob,
  type EngagementJob,
  type HoldExpiryJob,
  type WebhookDeliveryJob,
} from "@docbook/queue";
import { prisma } from "@docbook/database";
import { beat, reportError, startIntegrationKeys, startSiteWatch } from "@docbook/business-logic";
import { processEmailRetryJob } from "./processors/email-retry";
import { processEngagementJob } from "./processors/engagement";
import { processHoldExpiryJob } from "./processors/hold-expiry";
import { processWebhookDeliveryJob } from "./processors/webhook-delivery";
import { startFailedJobAlerts } from "./failed-job-alerts";

async function main() {
  if (!isQueueEnabled()) {
    console.error(
      "[docbook:workers] REDIS_URL is not set — refusing to start. Set REDIS_URL and retry.",
    );
    process.exit(1);
  }

  const connection = getRedisConnection();
  if (!connection) {
    console.error("[docbook:workers] Could not create Redis connection.");
    process.exit(1);
  }

  // Before any job: refunds and emails need the keys saved in Settings.
  await startIntegrationKeys(prisma);

  await ensureHoldExpirySweep(60_000);
  await ensureEngagementSweep(5 * 60_000);

  const holdWorker = new Worker<HoldExpiryJob>(
    QUEUE_HOLD_EXPIRY,
    processHoldExpiryJob,
    { connection, concurrency: 1 },
  );
  const emailWorker = new Worker<EmailRetryJob>(
    QUEUE_EMAIL_RETRY,
    processEmailRetryJob,
    { connection, concurrency: 2 },
  );
  const webhookWorker = new Worker<WebhookDeliveryJob>(
    QUEUE_WEBHOOK_DELIVERY,
    processWebhookDeliveryJob,
    { connection, concurrency: 4 },
  );

  const engagementWorker = new Worker<EngagementJob>(
    QUEUE_ENGAGEMENT,
    processEngagementJob,
    { connection, concurrency: 1 },
  );
  // BullMQ needs an "error" listener: without one a Redis hiccup is an
  // unhandled error that can stop the process from taking jobs.
  for (const [name, w] of [
    ["hold-expiry", holdWorker],
    ["email-retry", emailWorker],
    ["webhook-delivery", webhookWorker],
    ["engagement", engagementWorker],
  ] as const) {
    w.on("error", (err) => console.error(`[workers] ${name} worker error`, err));
    w.on("failed", (_job, err) => reportError(prisma, { source: "jobs", place: `queue: ${name}`, error: err }));
  }
  // Signs of life come from finished jobs, so a worker that runs but does no work counts as stopped.
  holdWorker.on("completed", () => void beat(prisma, "jobs").catch(() => undefined));
  engagementWorker.on("completed", () => void beat(prisma, "sweep").catch(() => undefined));
  engagementWorker.on("failed", (job, err) => {
    console.error(
      `[docbook:workers] engagement-sweep ${job?.id} failed`,
      err.message,
    );
  });

  holdWorker.on("completed", (job, result) => {
    console.info(
      `[docbook:workers] hold-expiry ${job.id} completed`,
      result,
    );
  });
  holdWorker.on("failed", (job, err) => {
    console.error(
      `[docbook:workers] hold-expiry ${job?.id} failed`,
      err.message,
    );
  });
  emailWorker.on("completed", (job, result) => {
    console.info(
      `[docbook:workers] email-retry ${job.id} completed`,
      result,
    );
  });
  emailWorker.on("failed", (job, err) => {
    console.error(
      `[docbook:workers] email-retry ${job?.id} failed`,
      err.message,
    );
  });
  webhookWorker.on("completed", (job, result) => {
    console.info(
      `[docbook:workers] webhook-delivery ${job.id} completed`,
      result,
    );
  });
  webhookWorker.on("failed", (job, err) => {
    console.error(
      `[docbook:workers] webhook-delivery ${job?.id} failed`,
      err.message,
    );
  });

  console.info(
    "[docbook:workers] listening on hold-expiry + email-retry + webhook-delivery + engagement-sweep",
  );

  const stopAlerts = startFailedJobAlerts(connection);
  const stopWatch = startSiteWatch(prisma, "workers");

  const shutdown = async () => {
    stopAlerts();
    stopWatch();
    await Promise.all([
      holdWorker.close(),
      emailWorker.close(),
      webhookWorker.close(),
      engagementWorker.close(),
    ]);
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
