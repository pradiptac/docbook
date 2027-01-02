import { Prisma, type PrismaClient } from "@docbook/database";
import { notifyUser } from "../engagement/inbox";
import { appLink, sendWhatsAppTemplate } from "../engagement/whatsapp";
import { getEmailProvider, type EmailProvider } from "../notifications/provider";
import { getSystemSetting } from "../settings/service";
import { alertRecipients } from "./job-alerts";

/**
 * Watches the site and tells Super Admins when errors rise, payments fail or
 * a part stops working. The website and the workers both run the same check,
 * so each one notices when the other has stopped.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Parts that give a sign of life, and how long one may be quiet. */
export const BEATS = {
  web: { label: "Website", quietMinutes: 10 },
  jobs: { label: "Background jobs", quietMinutes: 10 },
  sweep: { label: "Reminders and daily jobs", quietMinutes: 45 },
} as const;
export type BeatName = keyof typeof BEATS;
const BEAT_NAMES = Object.keys(BEATS) as BeatName[];

export async function beat(db: PrismaClient, name: BeatName, now = new Date()): Promise<void> {
  await db.heartbeat.upsert({ where: { name }, create: { name, at: now }, update: { at: now } });
}

const DEFAULT_ERRORS = 10;
const DEFAULT_PAYMENTS = 5;
/** An hour must also be this many times busier than a usual one. */
const RISE = 3;
const WEBHOOKS = 3;

type Numbers = {
  errorsHour: number;
  errorsWeek: number;
  failedHour: number;
  paidHour: number;
  webhooksHour: number;
  beats: Partial<Record<BeatName, Date>>;
};
type Limits = { errors: number; payments: number };
export type AlertSignal = { kind: string; title: string; detail: string };

/** Pure: what is wrong now. A part that never gave a sign of life is not running here and is left out. */
export function siteProblems(n: Numbers, limits: Limits, now: Date): AlertSignal[] {
  const out: AlertSignal[] = [];
  if (n.errorsHour >= limits.errors && n.errorsHour >= (RISE * (n.errorsWeek - n.errorsHour)) / (7 * 24)) {
    out.push({
      kind: "errors",
      title: `${n.errorsHour} errors in the last hour`,
      detail: "More than usual. Open the errors page to see what fails and where.",
    });
  }
  if (n.failedHour >= limits.payments && n.failedHour > n.paidHour) {
    out.push({
      kind: "payments",
      title: `${n.failedHour} payments failed in the last hour`,
      detail: `${n.paidHour} went through. Check the payment provider's status page and the keys in Settings.`,
    });
  }
  if (n.webhooksHour >= WEBHOOKS) {
    out.push({
      kind: "payment-messages",
      title: "Payment messages could not be handled",
      detail: `${n.webhooksHour} messages from the payment provider failed in the last hour. People may have paid without getting their booking.`,
    });
  }
  for (const name of BEAT_NAMES) {
    const at = n.beats[name];
    if (!at) continue;
    const quiet = Math.floor((now.getTime() - at.getTime()) / MINUTE);
    if (quiet < BEATS[name].quietMinutes) continue;
    out.push({
      kind: `stopped:${name}`,
      title: `${BEATS[name].label} stopped`,
      detail: `No sign of life since ${quiet < 120 ? `${quiet} minutes` : `${Math.floor(quiet / 60)} hours`}. On the server, run: docker logs ${name === "web" ? "docbook-web" : "docbook-workers"}`,
    });
  }
  return out;
}

async function readNumbers(db: PrismaClient, now: Date): Promise<Numbers> {
  const hour = new Date(now.getTime() - HOUR);
  const errors = async (since: Date) =>
    (await db.appErrorSlot.aggregate({ where: { slot: { gt: since }, error: { status: { not: "IGNORED" } } }, _sum: { count: true } }))._sum
      .count ?? 0;
  const [errorsHour, errorsWeek, failedHour, paidHour, webhooksHour, beats] = await Promise.all([
    errors(hour),
    errors(new Date(now.getTime() - 7 * DAY)),
    // Not payments marked FAILED: an order replaced because the coupon changed is one too.
    db.webhookEvent.count({ where: { eventType: "payment.failed", receivedAt: { gt: hour } } }),
    db.payment.count({ where: { paidAt: { gt: hour } } }),
    db.webhookEvent.count({ where: { status: "FAILED", receivedAt: { gt: hour } } }),
    db.heartbeat.findMany(),
  ]);
  return {
    errorsHour,
    errorsWeek,
    failedHour,
    paidHour,
    webhooksHour,
    beats: Object.fromEntries(beats.filter((b) => b.name in BEATS).map((b) => [b.name, b.at])),
  };
}

const number = (v: string | null, fallback: number) => (v && /^\d+$/.test(v) && Number(v) > 0 ? Number(v) : fallback);

async function readLimits(db: PrismaClient): Promise<Limits> {
  const [errors, payments] = await Promise.all([
    getSystemSetting(db, "alerts.errors_per_hour"),
    getSystemSetting(db, "alerts.failed_payments_per_hour"),
  ]);
  return { errors: number(errors.value, DEFAULT_ERRORS), payments: number(payments.value, DEFAULT_PAYMENTS) };
}

async function emailsFor(db: PrismaClient): Promise<string[]> {
  const [on, list] = await Promise.all([
    getSystemSetting(db, "alerts.email"),
    getSystemSetting(db, "alerts.recipients", "JOB_ALERT_EMAILS"),
  ]);
  return on.value === "false" ? [] : alertRecipients(db, list.value ?? undefined);
}

const link = () => appLink("/admin/errors");
async function emailAll(email: EmailProvider, to: string[], title: string, detail: string) {
  let sent = 0;
  for (const address of to) {
    const r = await email
      .send({ to: address, subject: `[DoctorX] ${title}`, text: `${title}\n\n${detail}\n\n${link()}` })
      .catch(() => null);
    if (r) sent += 1;
  }
  return sent;
}

/** Inbox notice (and push) to every Super Admin, plus email and WhatsApp as set in Settings > Alerts. Never throws. */
export async function tellSuperAdmins(
  db: PrismaClient,
  a: { title: string; detail: string },
  email: EmailProvider = getEmailProvider(),
  now = new Date(),
) {
  const admins = await db.userRole.findMany({ where: { role: "SUPER_ADMIN" }, select: { userId: true } });
  for (const { userId } of admins)
    await notifyUser(db, { userId, kind: "system", title: a.title, body: a.detail, href: "/admin/errors" }, { now }).catch(() => null);
  const emails = await emailAll(email, await emailsFor(db).catch(() => []), a.title, a.detail);
  let whatsapp = 0;
  const wa = await getSystemSetting(db, "alerts.whatsapp").catch(() => null);
  if (wa?.value === "true") {
    for (const { userId } of admins) {
      if ((await sendWhatsAppTemplate(db, { userId, kind: "site_alert", template: "site_alert", params: [a.title, link()] })) === "SENT")
        whatsapp += 1;
    }
  }
  return { notices: admins.length, emails, emailProvider: email.name, whatsapp, whatsappOn: wa?.value === "true" };
}

/** Opens, repeats once a day and closes alerts. The website and the workers can run it at the same moment: one of them sends. */
export async function checkSite(db: PrismaClient, now = new Date(), email: EmailProvider = getEmailProvider()) {
  const [numbers, limits] = await Promise.all([readNumbers(db, now), readLimits(db)]);
  const problems = siteProblems(numbers, limits, now);
  let told = 0;
  for (const p of problems) {
    const open = await db.siteAlert.findUnique({ where: { openKey: p.kind } });
    if (open) {
      const again = await db.siteAlert.updateMany({
        where: { id: open.id, closedAt: null, notifiedAt: { lte: new Date(now.getTime() - DAY) } },
        data: { title: p.title, detail: p.detail, notifiedAt: now },
      });
      if (!again.count) continue;
    } else {
      try {
        // Gone for less than an hour: the same trouble, already told.
        const recent = await db.siteAlert.findFirst({
          where: { kind: p.kind, closedAt: { gt: new Date(now.getTime() - HOUR) } },
          orderBy: { closedAt: "desc" },
        });
        if (recent) {
          await db.siteAlert.update({ where: { id: recent.id }, data: { openKey: p.kind, closedAt: null } });
          continue;
        }
        await db.siteAlert.create({ data: { ...p, openKey: p.kind, openedAt: now, notifiedAt: now } });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
        throw error;
      }
    }
    await tellSuperAdmins(db, p, email, now);
    told += 1;
  }
  const closed = await db.siteAlert.updateMany({
    where: { closedAt: null, kind: { notIn: problems.map((p) => p.kind) } },
    data: { closedAt: now, openKey: null },
  });
  return { told, open: problems.length, closed: closed.count };
}

export async function siteStatus(db: PrismaClient, now = new Date()) {
  const [n, alerts, errorsDay] = await Promise.all([
    readNumbers(db, now),
    db.siteAlert.findMany({ orderBy: { openedAt: "desc" }, take: 200 }),
    db.appErrorSlot.aggregate({ where: { slot: { gt: new Date(now.getTime() - DAY) } }, _sum: { count: true } }),
  ]);
  return {
    errorsHour: n.errorsHour,
    errorsDay: errorsDay._sum.count ?? 0,
    failedHour: n.failedHour,
    paidHour: n.paidHour,
    beats: BEAT_NAMES.map((name) => {
      const at = n.beats[name];
      return {
        name,
        label: BEATS[name].label,
        at: at?.toISOString() ?? null,
        state: !at
          ? ("none" as const)
          : now.getTime() - at.getTime() < BEATS[name].quietMinutes * MINUTE
            ? ("ok" as const)
            : ("stopped" as const),
      };
    }),
    alerts: alerts.map((a) => ({
      id: a.id,
      title: a.title,
      detail: a.detail,
      openedAt: a.openedAt.toISOString(),
      closedAt: a.closedAt?.toISOString() ?? null,
    })),
  };
}
export type SiteStatus = Awaited<ReturnType<typeof siteStatus>>;

/**
 * Starts the watch in a long-running process. Waits ten minutes before the
 * first check, so parts that start together are not reported as stopped.
 * The website also emails when the database itself cannot be reached; the
 * addresses are remembered from the last good check.
 */
export function startSiteWatch(db: PrismaClient, part: "web" | "workers"): () => void {
  const started = Date.now();
  let busy = false;
  let missed = 0;
  let remembered: string[] = [];
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      if (part === "web") await beat(db, "web");
      remembered = await emailsFor(db);
      missed = 0;
      if (Date.now() - started >= 10 * MINUTE) await checkSite(db);
    } catch (error) {
      missed += 1;
      console.error("[docbook] site check failed", error instanceof Error ? error.name : "");
      const down =
        missed === 3 &&
        part === "web" &&
        !(await db.$queryRaw`SELECT 1`.then(
          () => true,
          () => false,
        ));
      if (down)
        await emailAll(
          getEmailProvider(),
          remembered,
          "The database cannot be reached",
          "Most of the site does not work. On the server, run: docker logs docbook-postgres",
        );
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(() => void tick(), 2 * MINUTE);
  timer.unref?.();
  void tick();
  return () => clearInterval(timer);
}
