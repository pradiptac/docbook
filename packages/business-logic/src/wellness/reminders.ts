import type { PrismaClient, WellnessReminder } from "@docbook/database";
import { wellnessReminderSchema } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { inQuietHours, notifyUser } from "../engagement/inbox";
import { istDateString, istMinuteOfDay } from "../engagement/dates";
import { getLabsConfig } from "../labs/config";
import { serverTranslator, userLocale } from "../users/locale";

/** Defaults shown before the patient saves anything (everything off). */
export const WELLNESS_DEFAULTS = {
  waterOn: false,
  waterEveryMin: 120,
  moveOn: false,
  moveEveryMin: 60,
  dayStartMin: 8 * 60,
  dayEndMin: 21 * 60,
  checkupOn: false,
  checkupEveryMonths: 12,
  quietStartMin: null as number | null,
  quietEndMin: null as number | null,
};

/** The sweep runs every few minutes: a reminder may be this early. */
const SLACK_MS = 3 * 60_000;

export type WellnessKind = "water" | "move" | "checkup";

type Settings = Pick<
  WellnessReminder,
  | "waterOn"
  | "waterEveryMin"
  | "moveOn"
  | "moveEveryMin"
  | "dayStartMin"
  | "dayEndMin"
  | "checkupOn"
  | "checkupEveryMonths"
  | "quietStartMin"
  | "quietEndMin"
  | "lastWaterAt"
  | "lastMoveAt"
  | "checkupNudgedFor"
>;

/** YYYY-MM-DD a checkup is due: the last visit plus the interval in months. */
export function checkupDueDate(lastVisitAt: Date | null, months: number): string | null {
  if (!lastVisitAt) return null;
  const d = new Date(lastVisitAt.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return istDateString(d);
}

/**
 * Which reminders are due now. Nothing is sent in quiet hours or outside the
 * patient's day; water and movement repeat at their interval.
 */
export function dueWellnessReminders(s: Settings, now: Date, lastVisitAt: Date | null): WellnessKind[] {
  const minute = istMinuteOfDay(now);
  if (inQuietHours({ quietStartMin: s.quietStartMin, quietEndMin: s.quietEndMin }, minute)) return [];
  if (minute < s.dayStartMin || minute >= s.dayEndMin) return [];
  const out: WellnessKind[] = [];
  const due = (last: Date | null, everyMin: number) => !last || now.getTime() - last.getTime() >= everyMin * 60_000 - SLACK_MS;
  if (s.waterOn && due(s.lastWaterAt, s.waterEveryMin)) out.push("water");
  if (s.moveOn && due(s.lastMoveAt, s.moveEveryMin)) out.push("move");
  if (s.checkupOn) {
    const dueOn = checkupDueDate(lastVisitAt, s.checkupEveryMonths);
    if (dueOn && istDateString(now) >= dueOn && s.checkupNudgedFor !== dueOn && minute >= 10 * 60) out.push("checkup");
  }
  return out;
}

/* ---------------- Patient settings ---------------- */

async function lastVisit(db: PrismaClient, userId: string): Promise<Date | null> {
  const a = await db.appointment.findFirst({
    where: { patientUserId: userId, status: "COMPLETED" },
    orderBy: { startsAt: "desc" },
    select: { startsAt: true },
  });
  return a?.startsAt ?? null;
}

export async function getWellnessReminders(db: PrismaClient, userId: string) {
  const [row, visit, config] = await Promise.all([
    db.wellnessReminder.findUnique({ where: { userId } }),
    lastVisit(db, userId),
    getLabsConfig(db),
  ]);
  const s = row ?? { ...WELLNESS_DEFAULTS };
  return {
    enabled: config.wellnessEnabled,
    settings: {
      waterOn: s.waterOn,
      waterEveryMin: s.waterEveryMin,
      moveOn: s.moveOn,
      moveEveryMin: s.moveEveryMin,
      dayStartMin: s.dayStartMin,
      dayEndMin: s.dayEndMin,
      checkupOn: s.checkupOn,
      checkupEveryMonths: s.checkupEveryMonths,
      quietStartMin: s.quietStartMin,
      quietEndMin: s.quietEndMin,
    },
    lastVisitAt: visit?.toISOString() ?? null,
    checkupDue: checkupDueDate(visit, s.checkupEveryMonths),
  };
}

export async function updateWellnessReminders(db: PrismaClient, userId: string, raw: unknown, now = new Date()) {
  const r = wellnessReminderSchema.safeParse(raw ?? {});
  if (!r.success) throw new AuthorizationError("VALIDATION_ERROR", r.error.issues[0]?.message ?? "Check the form.", 400);
  const input = r.data;
  const config = await getLabsConfig(db);
  if (!config.wellnessEnabled) throw new AuthorizationError("WELLNESS_OFF", "Wellness reminders aren't available right now.", 409);
  const prev = await db.wellnessReminder.findUnique({ where: { userId } });
  // Turning a reminder on starts its clock now, so the first one comes after one interval.
  const data = {
    ...input,
    lastWaterAt: input.waterOn && !prev?.waterOn ? now : prev?.lastWaterAt ?? null,
    lastMoveAt: input.moveOn && !prev?.moveOn ? now : prev?.lastMoveAt ?? null,
  };
  await db.wellnessReminder.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return getWellnessReminders(db, userId);
}

/* ---------------- Sweep ---------------- */

/** Push text keys (sent in the patient's language, English by default). */
const COPY = {
  water: { title: "server.wellWaterTitle", body: "server.wellWaterBody", href: "/patient/reminders" },
  move: { title: "server.wellMoveTitle", body: "server.wellMoveBody", href: "/patient/reminders" },
  checkup: { title: "server.wellCheckupTitle", body: "server.wellCheckupBody", href: "/search" },
} as const satisfies Record<WellnessKind, { title: string; body: string; href: string }>;

/** A reminder's title and body in the given locale. */
export function wellnessReminderText(kind: WellnessKind, preferredLocale: string | null | undefined) {
  const tr = serverTranslator(userLocale(preferredLocale));
  const c = COPY[kind];
  return { title: tr(c.title), body: tr(c.body), href: c.href };
}

/** Engagement sweep step: water, movement and checkup reminders by push. */
export async function sendWellnessReminders(db: PrismaClient, now = new Date()): Promise<{ wellnessPushes: number }> {
  const config = await getLabsConfig(db);
  if (!config.wellnessEnabled) return { wellnessPushes: 0 };
  const rows = await db.wellnessReminder.findMany({
    where: { OR: [{ waterOn: true }, { moveOn: true }, { checkupOn: true }] },
    take: 5000,
  });
  let sent = 0;
  for (const s of rows) {
    const visit = s.checkupOn ? await lastVisit(db, s.userId) : null;
    const due = dueWellnessReminders(s, now, visit);
    if (!due.length) continue;
    const data: { lastWaterAt?: Date; lastMoveAt?: Date; checkupNudgedFor?: string } = {};
    for (const kind of due) {
      if (kind === "water") data.lastWaterAt = now;
      if (kind === "move") data.lastMoveAt = now;
      if (kind === "checkup") data.checkupNudgedFor = checkupDueDate(visit, s.checkupEveryMonths) ?? undefined;
    }
    // Claim the slot first so two sweeps never both send it.
    await db.wellnessReminder.update({ where: { userId: s.userId }, data });
    const user = await db.user.findUnique({ where: { id: s.userId }, select: { preferredLocale: true } });
    for (const kind of due) {
      const c = wellnessReminderText(kind, user?.preferredLocale);
      await notifyUser(db, { userId: s.userId, kind: "reminder", title: c.title, body: c.body, href: c.href }, { now, inbox: kind === "checkup" });
      sent += 1;
    }
  }
  return { wellnessPushes: sent };
}
