import type { PrismaClient } from "@docbook/database";
import type { EmailProvider } from "../notifications/provider";

/** Persisted between checks (Redis in the worker; a Map in tests). */
export type JobAlertStore = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<unknown>;
};

export type QueueFailedCounts = Array<{ name: string; failed: number }>;

export type JobAlertConfig = {
  /** New failures since the last alert needed to send another. */
  minNewFailures: number;
  /** Quiet period between alerts. */
  cooldownMs: number;
  /** Comma-separated override; otherwise every SUPER_ADMIN. */
  recipients?: string;
  appUrl?: string;
  platformName?: string;
};

export function jobAlertConfigFromEnv(
  env: Record<string, string | undefined> = process.env,
): JobAlertConfig {
  const int = (raw: string | undefined, fallback: number) => {
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
  };
  return {
    minNewFailures: int(env.JOB_ALERT_MIN_NEW_FAILURES, 5),
    cooldownMs: int(env.JOB_ALERT_COOLDOWN_MS, 60 * 60_000),
    recipients: env.JOB_ALERT_EMAILS?.trim() || undefined,
    appUrl: (env.NEXT_PUBLIC_APP_URL || env.BETTER_AUTH_URL)?.replace(/\/$/, ""),
  };
}

const KEY_BASELINE = "docbook:job-alert:failed-baseline";
const KEY_LAST_SENT = "docbook:job-alert:last-sent-at";

/** JOB_ALERT_EMAILS, or every Super Admin. */
export async function alertRecipients(db: PrismaClient, override?: string) {
  if (override) {
    return override
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /.+@.+\..+/.test(s))
      .slice(0, 10);
  }
  const admins = await db.userRole.findMany({
    where: { role: "SUPER_ADMIN" },
    select: { user: { select: { email: true } } },
    take: 10,
  });
  return [...new Set(admins.map((a) => a.user.email).filter(Boolean))];
}

/**
 * Email admins when background jobs start failing. Sends when the total
 * failed count has grown by at least `minNewFailures` since the last alert
 * and the cooldown has passed. A falling count (failed jobs retried or
 * cleared) resets the baseline so the next burst is reported.
 */
export async function checkFailedJobAlerts(
  db: PrismaClient,
  input: {
    counts: QueueFailedCounts;
    store: JobAlertStore;
    email: EmailProvider;
    config: JobAlertConfig;
    now?: Date;
  },
): Promise<{ sent: boolean; total: number; newFailures: number; reason?: string }> {
  const now = input.now ?? new Date();
  const total = input.counts.reduce((sum, q) => sum + Math.max(0, q.failed), 0);
  const baseline = Number((await input.store.get(KEY_BASELINE)) ?? 0) || 0;
  const lastSent = Number((await input.store.get(KEY_LAST_SENT)) ?? 0) || 0;

  if (total < baseline) {
    await input.store.set(KEY_BASELINE, String(total));
    return { sent: false, total, newFailures: 0, reason: "count fell" };
  }
  const newFailures = total - baseline;
  if (newFailures < input.config.minNewFailures) {
    return { sent: false, total, newFailures, reason: "below threshold" };
  }
  if (lastSent && now.getTime() - lastSent < input.config.cooldownMs) {
    return { sent: false, total, newFailures, reason: "cooldown" };
  }

  const to = await alertRecipients(db, input.config.recipients);
  if (!to.length) {
    return { sent: false, total, newFailures, reason: "no recipients" };
  }

  const name = input.config.platformName ?? "DoctorX";
  const link = input.config.appUrl ? `${input.config.appUrl}/admin/jobs` : "/admin/jobs";
  const lines = input.counts
    .filter((q) => q.failed > 0)
    .map((q) => `- ${q.name}: ${q.failed} failed`);
  const subject = `[${name}] ${newFailures} new failed background job${newFailures === 1 ? "" : "s"}`;
  const text = [
    `${newFailures} background job${newFailures === 1 ? " has" : "s have"} failed since the last alert (${total} failed in total).`,
    "",
    ...lines,
    "",
    `Review and retry them: ${link}`,
    "",
    "You get this at most once per cooldown window while failures keep growing.",
  ].join("\n");

  let delivered = 0;
  for (const recipient of to) {
    try {
      await input.email.send({ to: recipient, subject, text });
      delivered += 1;
    } catch {
      /* try the next admin */
    }
  }
  if (!delivered) {
    return { sent: false, total, newFailures, reason: "email failed" };
  }

  await input.store.set(KEY_BASELINE, String(total));
  await input.store.set(KEY_LAST_SENT, String(now.getTime()));
  await db.auditLog
    .create({
      data: {
        actorId: null,
        action: "system.job_failure_alert",
        entityType: "platform",
        entityId: null,
        metadata: { total, newFailures, recipients: delivered },
      },
    })
    .catch(() => undefined);
  return { sent: true, total, newFailures };
}
