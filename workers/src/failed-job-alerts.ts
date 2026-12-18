import type IORedis from "ioredis";
import { prisma } from "@docbook/database";
import {
  checkFailedJobAlerts,
  getEmailProvider,
  getPlatformBranding,
  getQueueOverview,
  jobAlertConfigFromEnv,
} from "@docbook/business-logic";

/**
 * Every JOB_ALERT_INTERVAL_MS (default 5 min), email admins when background
 * jobs keep failing. Set JOB_ALERT_INTERVAL_MS=0 to turn it off.
 */
export function startFailedJobAlerts(redis: IORedis): () => void {
  const raw = process.env.JOB_ALERT_INTERVAL_MS?.trim();
  const intervalMs = raw === undefined || raw === "" ? 5 * 60_000 : Number(raw);
  if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
    console.info("[docbook:workers] failed-job alerts disabled");
    return () => {};
  }

  const store = {
    get: (key: string) => redis.get(key),
    set: (key: string, value: string) => redis.set(key, value),
  };

  const tick = async () => {
    try {
      const overview = await getQueueOverview();
      const counts = overview.queues.map((q) => ({
        name: q.name,
        failed: q.counts?.failed ?? 0,
      }));
      const branding = await getPlatformBranding(prisma).catch(() => null);
      const result = await checkFailedJobAlerts(prisma, {
        counts,
        store,
        email: getEmailProvider(),
        config: {
          ...jobAlertConfigFromEnv(),
          platformName: branding?.platformName ?? undefined,
        },
      });
      if (result.sent) {
        console.warn(
          `[docbook:workers] failed-job alert sent: ${result.newFailures} new, ${result.total} total`,
        );
      }
    } catch (err) {
      console.error(
        "[docbook:workers] failed-job alert check errored",
        err instanceof Error ? err.message : err,
      );
    }
  };

  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref?.();
  void tick();
  return () => clearInterval(timer);
}
