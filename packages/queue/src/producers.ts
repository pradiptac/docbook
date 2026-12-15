import { Queue } from "bullmq";
import { getRedisConnection, isQueueEnabled } from "./connection";
import {
  QUEUE_EMAIL_RETRY,
  QUEUE_HOLD_EXPIRY,
  type EmailRetryJob,
  type HoldExpiryJob,
} from "./names";

let holdQueue: Queue<HoldExpiryJob> | null | undefined;
let emailQueue: Queue<EmailRetryJob> | null | undefined;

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

/** Named queues for Super Admin inspection. */
export function listManagedQueues(): Array<{
  name: string;
  queue: Queue | null;
}> {
  return [
    { name: QUEUE_HOLD_EXPIRY, queue: getHoldQueue() },
    { name: QUEUE_EMAIL_RETRY, queue: getEmailQueue() },
  ];
}

/** Schedule a single-appointment expire after hold TTL (plus small buffer). */
export async function enqueueHoldExpiry(
  appointmentId: string,
  delayMs: number,
): Promise<boolean> {
  const queue = getHoldQueue();
  if (!queue) return false;
  await queue.add(
    "expire-one",
    { type: "expire-one", appointmentId },
    {
      delay: Math.max(0, delayMs),
      jobId: `hold-expire-${appointmentId}`,
      removeOnComplete: 100,
      removeOnFail: 200,
    },
  );
  return true;
}

/** Enqueue email delivery retry (BullMQ attempts handle backoff). */
export async function enqueueEmailRetry(job: EmailRetryJob): Promise<boolean> {
  const queue = getEmailQueue();
  if (!queue) return false;
  await queue.add("email-retry", job, {
    attempts: 5,
    backoff: { type: "exponential", delay: 5_000 },
    removeOnComplete: 100,
    removeOnFail: 200,
  });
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

export function resetQueuesForTests() {
  holdQueue = undefined;
  emailQueue = undefined;
}
