import type { PrismaClient } from "@docbook/database";
import { notifyUser } from "../engagement/inbox";
import { getEmailProvider, type EmailProvider } from "../notifications/provider";
import { alertRecipients, jobAlertConfigFromEnv } from "./job-alerts";

/**
 * What infrastructure/docker/backup.sh wrote about its runs. The app only
 * reads it: backups are made, tested and put back on the server.
 */

const HOUR = 3_600_000;
/** One a day, with room for a late or retried run. */
export const BACKUP_LATE_HOURS = 30;
/** A full copy of the database, whoever asked for it. */
const COPIES = ["daily", "manual", "deploy", "before-restore"];

type Run = { kind: string; ok: boolean; file: string | null; bytes: number | null; message: string | null; at: string };

/** Pure: none (never ran, as on a developer's computer), ok, or late. */
export function backupState(lastGood: Date | null, everRan: boolean, now: Date): "none" | "ok" | "late" {
  if (!everRan) return "none";
  return lastGood && now.getTime() - lastGood.getTime() <= BACKUP_LATE_HOURS * HOUR ? "ok" : "late";
}

export async function backupOverview(db: PrismaClient, now = new Date()) {
  const [rows, lastGood, lastTest] = await Promise.all([
    db.backupRun.findMany({ orderBy: { createdAt: "desc" }, take: 500 }),
    db.backupRun.findFirst({ where: { kind: { in: COPIES }, ok: true }, orderBy: { createdAt: "desc" } }),
    db.backupRun.findFirst({ where: { kind: "verify" }, orderBy: { createdAt: "desc" } }),
  ]);
  const dto = (r: (typeof rows)[number]): Run => ({
    kind: r.kind,
    ok: r.ok,
    file: r.file,
    bytes: r.bytes == null ? null : Number(r.bytes),
    message: r.message,
    at: r.createdAt.toISOString(),
  });
  return {
    state: backupState(lastGood?.createdAt ?? null, rows.length > 0, now),
    lastGood: lastGood && dto(lastGood),
    lastTest: lastTest && dto(lastTest),
    runs: rows.map((r) => ({ id: r.id, ...dto(r) })),
  };
}
export type BackupOverview = Awaited<ReturnType<typeof backupOverview>>;

const TITLE = "Backups need attention";

/** Tells Super Admins, once a day at most, when no good backup was made lately or the last test restore failed. */
export async function sendBackupAlerts(db: PrismaClient, now = new Date(), email: EmailProvider = getEmailProvider()) {
  const o = await backupOverview(db, now);
  const testFailed = o.lastTest != null && !o.lastTest.ok;
  if (o.state !== "late" && !testFailed) return { backupAlerts: 0 };
  const told = await db.inAppNotification.findFirst({
    where: { title: TITLE, createdAt: { gt: new Date(now.getTime() - 24 * HOUR) } },
    select: { id: true },
  });
  if (told) return { backupAlerts: 0 };
  const body =
    o.state === "late"
      ? `No good backup in the last ${BACKUP_LATE_HOURS} hours. On the server, run: docker logs docbook-backup`
      : "The last test restore failed. On the server, run: scripts/backup.sh verify";
  const admins = await db.userRole.findMany({ where: { role: "SUPER_ADMIN" }, select: { userId: true } });
  for (const a of admins)
    await notifyUser(db, { userId: a.userId, kind: "system", title: TITLE, body, href: "/admin/backups" }, { now }).catch(() => null);
  const cfg = jobAlertConfigFromEnv();
  const text = `${body}\n\n${cfg.appUrl ?? ""}/admin/backups`;
  for (const to of await alertRecipients(db, cfg.recipients))
    await email.send({ to, subject: `[DoctorX] ${TITLE}`, text }).catch(() => null);
  return { backupAlerts: admins.length };
}
