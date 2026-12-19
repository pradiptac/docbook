import { Queue } from "bullmq";
import { getRedisConnection, isQueueEnabled } from "./connection";
import {
  QUEUE_EMAIL_RETRY,
  QUEUE_ENGAGEMENT,
  type EngagementJob,
  QUEUE_HOLD_EXPIRY,
  QUEUE_WEBHOOK_DELIVERY,
  type EmailRetryJob,
  type HoldExpiryJob,
  type WebhookDeliveryJob,
} from "./names";

let holdQueue: Queue<HoldExpiryJob> | null | undefined;
let emailQueue: Queue<EmailRetryJob> | null | undefined;
let webhookQueue: Queue<WebhookDeliveryJob> | null | undefined;
let engagementQueue: Queue<EngagementJob> | null | undefined;

export function getHoldQueue(): Queue<HoldExpiryJob> | null {
  if (!isQueueEnabled()) return null;
  if (holdQueue !== undefined) return holdQueue;
  const connection = getRedisConnection();
  if (!connection) {
    holdQueue = null;
    return null;
  }
  holdQueue = new Queue<HoldExpiryJob>(QUEUE_HOLD_EXPIRY, { connection });
  return holdQueue;
}

export function getEmailQueue(): Queue<EmailRetryJob> | null {
  if (!isQueueEnabled()) return null;
  if (emailQueue !== undefined) return emailQueue;
  const connection = getRedisConnection();
  if (!connection) {
    emailQueue = null;
    return null;
  }
  emailQueue = new Queue<EmailRetryJob>(QUEUE_EMAIL_RETRY, { connection });
  return emailQueue;
}

export function getWebhookQueue(): Queue<WebhookDeliveryJob> | null {
  if (!isQueueEnabled()) return null;
  if (webhookQueue !== undefined) return webhookQueue;
  const connection = getRedisConnection();
  if (!connection) {
    webhookQueue = null;
    return null;
  }
  webhookQueue = new Queue<WebhookDeliveryJob>(QUEUE_WEBHOOK_DELIVERY, {
    connection,
  });
  return webhookQueue;
}

export function getEngagementQueue(): Queue<EngagementJob> | null {
  if (!isQueueEnabled()) return null;
  if (engagementQueue !== undefined) return engagementQueue;
  const connection = getRedisConnection();
  if (!connection) {
    engagementQueue = null;
    return null;
  }
  engagementQueue = new Queue<EngagementJob>(QUEUE_ENGAGEMENT, { connection });
  return engagementQueue;
}

/** Ensure the repeatable engagement sweep exists (idempotent by jobId). */
export async function ensureEngagementSweep(everyMs = 5 * 60_000): Promise<boolean> {
  const queue = getEngagementQueue();
  if (!queue) return false;
  await queue.add(
    "sweep",
    { type: "sweep" },
    {
      repeat: { every: everyMs },
      jobId: "engagement-sweep",
      removeOnComplete: 50,
      removeOnFail: 100,
    },
  );
  return true;
}

/** Named queues for Super Admin inspection. */
export function listManagedQueues(): Array<{
  name: string;
  queue: Queue | null;
}> {
  return [
    { name: QUEUE_HOLD_EXPIRY, queue: getHoldQueue() },
    { name: QUEUE_EMAIL_RETRY, queue: getEmailQueue() },
    { name: QUEUE_WEBHOOK_DELIVERY, queue: getWebhookQueue() },
    { name: QUEUE_ENGAGEMENT, queue: getEngagementQueue() },
  ];
}

/**
 * The shared Redis connection queues commands while Redis is down, so an
 * add() can wait forever and hang the request that made it (a booking, a
 * webhook). Give up after a few seconds; callers already treat failure as
 * "not queued".
 */
function withEnqueueTimeout<T>(p: Promise<T>, ms = 3_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Queue unavailable")), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/** Schedule a single-appointment expire after hold TTL (plus small buffer). */
export async function enqueueHoldExpiry(
  appointmentId: string,
  delayMs: number,
): Promise<boolean> {
  const queue = getHoldQueue();
  if (!queue) return false;
  await withEnqueueTimeout(queue.add(
    "expire-one",
    { type: "expire-one", appointmentId },
    {
      delay: Math.max(0, delayMs),
      jobId: `hold-expire-${appointmentId}`,
      removeOnComplete: 100,
      removeOnFail: 200,
    },
  ));
  return true;
}

/** Enqueue email delivery retry (BullMQ attempts handle backoff). */
export async function enqueueEmailRetry(job: EmailRetryJob): Promise<boolean> {
  const queue = getEmailQueue();
  if (!queue) return false;
  await withEnqueueTimeout(queue.add("email-retry", job, {
    attempts: 5,
    backoff: { type: "exponential", delay: 5_000 },
    removeOnComplete: 100,
    removeOnFail: 200,
  }));
  return true;
}

/** Ensure a repeatable hold-expiry sweep exists (idempotent by jobId). */
export async function ensureHoldExpirySweep(
  everyMs = 60_000,
): Promise<boolean> {
  const queue = getHoldQueue();
  if (!queue) return false;
  await queue.add(
    "sweep",
    { type: "sweep" },
    {
      repeat: { every: everyMs },
      jobId: "hold-expiry-sweep",
      removeOnComplete: 50,
      removeOnFail: 100,
    },
  );
  return true;
}

/** Enqueue outbound partner webhook delivery with exponential backoff. */
export async function enqueueWebhookDelivery(
  job: WebhookDeliveryJob,
): Promise<boolean> {
  const queue = getWebhookQueue();
  if (!queue) return false;
  await withEnqueueTimeout(queue.add("webhook-delivery", job, {
    jobId: job.replayAt
      ? `webhook-delivery-${job.deliveryDbId}-r${job.replayAt}`
      : `webhook-delivery-${job.deliveryDbId}`,
    attempts: 5,
    backoff: { type: "exponential", delay: 5_000 },
    removeOnComplete: 200,
    removeOnFail: 400,
  }));
  return true;
}

export function resetQueuesForTests() {
  holdQueue = undefined;
  emailQueue = undefined;
  webhookQueue = undefined;
  engagementQueue = undefined;
}
