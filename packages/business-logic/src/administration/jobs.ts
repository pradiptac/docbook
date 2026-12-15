import {
  listManagedQueues,
  QUEUE_EMAIL_RETRY,
  QUEUE_HOLD_EXPIRY,
  QUEUE_WEBHOOK_DELIVERY,
  isQueueEnabled,
} from "@docbook/queue";
import { AuthorizationError } from "../authz/permissions";

const JOB_STATES = [
  "waiting",
  "active",
  "delayed",
  "completed",
  "failed",
  "paused",
  "wait",
] as const;

export type JobState = (typeof JOB_STATES)[number];

function requireQueue(name: string) {
  if (!isQueueEnabled()) {
    throw new AuthorizationError(
      "QUEUE_DISABLED",
      "REDIS_URL is not configured; BullMQ queues are offline.",
      503,
    );
  }
  const entry = listManagedQueues().find((q) => q.name === name);
  if (!entry?.queue) {
    throw new AuthorizationError(
      "QUEUE_NOT_FOUND",
      `Unknown or unavailable queue: ${name}`,
      404,
    );
  }
  return entry.queue;
}

export function listQueueNames() {
  return [
    QUEUE_HOLD_EXPIRY,
    QUEUE_EMAIL_RETRY,
    QUEUE_WEBHOOK_DELIVERY,
  ] as const;
}

export async function getQueueOverview() {
  const enabled = isQueueEnabled();
  const queues = [];
  for (const { name, queue } of listManagedQueues()) {
    if (!queue) {
      queues.push({
        name,
        available: false,
        counts: null as Record<string, number> | null,
      });
      continue;
    }
    const counts = await queue.getJobCounts(
      "waiting",
      "active",
      "delayed",
      "completed",
      "failed",
      "paused",
    );
    queues.push({ name, available: true, counts });
  }
  return { enabled, queues };
}

export async function listQueueJobs(
  queueName: string,
  opts: { state?: JobState; start?: number; end?: number } = {},
) {
  const queue = requireQueue(queueName);
  const state = opts.state ?? "failed";
  const start = opts.start ?? 0;
  const end = opts.end ?? 49;
  const jobs = await queue.getJobs([state], start, end, false);
  return {
    queue: queueName,
    state,
    results: jobs.map((job) => ({
      id: job.id,
      name: job.name,
      timestamp: job.timestamp,
      processedOn: job.processedOn ?? null,
      finishedOn: job.finishedOn ?? null,
      attemptsMade: job.attemptsMade,
      failedReason: job.failedReason ?? null,
      data: job.data,
    })),
  };
}

export async function retryQueueJob(queueName: string, jobId: string) {
  const queue = requireQueue(queueName);
  const job = await queue.getJob(jobId);
  if (!job) {
    throw new AuthorizationError("JOB_NOT_FOUND", "Job not found.", 404);
  }
  await job.retry();
  return { queue: queueName, jobId, retried: true };
}

export async function cleanQueue(
  queueName: string,
  opts: { status?: "completed" | "failed"; graceMs?: number; limit?: number } = {},
) {
  const queue = requireQueue(queueName);
  const status = opts.status ?? "completed";
  const graceMs = opts.graceMs ?? 60_000;
  const limit = opts.limit ?? 1000;
  const removed = await queue.clean(graceMs, limit, status);
  return {
    queue: queueName,
    status,
    removedCount: removed.length,
    removedIds: removed,
  };
}
