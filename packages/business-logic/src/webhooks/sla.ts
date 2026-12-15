import type { PrismaClient } from "@docbook/database";

export type WebhookSlaSummary = {
  windowHours: number;
  total: number;
  delivered: number;
  failed: number;
  pending: number;
  successRate: number;
  p50LatencyMs: number | null;
  p95LatencyMs: number | null;
  avgLatencyMs: number | null;
  deadLetterCount: number;
};

function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[idx] ?? null;
}

export async function getWebhookSlaSummary(
  db: PrismaClient,
  opts: {
    clinicId?: string;
    doctorProfileId?: string;
    windowHours?: number;
  } = {},
): Promise<WebhookSlaSummary> {
  const windowHours = opts.windowHours ?? 24;
  const since = new Date(Date.now() - windowHours * 3600_000);

  const endpoints = await db.webhookEndpoint.findMany({
    where: {
      ...(opts.clinicId ? { clinicId: opts.clinicId } : {}),
      ...(opts.doctorProfileId ? { doctorProfileId: opts.doctorProfileId } : {}),
    },
    select: { id: true },
  });
  const endpointIds = endpoints.map((e) => e.id);
  if (!endpointIds.length) {
    return {
      windowHours,
      total: 0,
      delivered: 0,
      failed: 0,
      pending: 0,
      successRate: 1,
      p50LatencyMs: null,
      p95LatencyMs: null,
      avgLatencyMs: null,
      deadLetterCount: 0,
    };
  }

  const deliveries = await db.webhookDelivery.findMany({
    where: {
      endpointId: { in: endpointIds },
      createdAt: { gte: since },
    },
    select: {
      status: true,
      createdAt: true,
      completedAt: true,
      attempts: true,
    },
  });

  const latencies: number[] = [];
  let delivered = 0;
  let failed = 0;
  let pending = 0;
  let deadLetterCount = 0;

  for (const d of deliveries) {
    const status = d.status.toUpperCase();
    if (status === "DELIVERED" || status === "SUCCESS") {
      delivered += 1;
      if (d.completedAt) {
        latencies.push(d.completedAt.getTime() - d.createdAt.getTime());
      }
    } else if (status === "FAILED" || status === "DEAD") {
      failed += 1;
      if (status === "DEAD" || d.attempts >= 5) deadLetterCount += 1;
    } else {
      pending += 1;
    }
  }

  latencies.sort((a, b) => a - b);
  const total = deliveries.length;
  const successRate = total === 0 ? 1 : delivered / total;
  const avgLatencyMs = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : null;

  return {
    windowHours,
    total,
    delivered,
    failed,
    pending,
    successRate: Math.round(successRate * 1000) / 1000,
    p50LatencyMs: percentile(latencies, 50),
    p95LatencyMs: percentile(latencies, 95),
    avgLatencyMs,
    deadLetterCount,
  };
}
