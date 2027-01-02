import { Prisma, type PrismaClient } from "@docbook/database";
import {
  dropRepeatedWorkouts,
  istDayOf,
  istDayStart,
  PHONE_KINDS,
  PHONE_READING_KINDS,
  shiftDay,
  type PhoneKind,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { ACTIVITY_BACK_DAYS, getActivityConfig } from "./activity";
import { dateOnly, istDateString } from "./dates";
import { VITAL_TYPES } from "./health-record";

/**
 * Health tracker, phase 2: steps, workouts, heart rate, sleep and (only when
 * turned on) weight, blood pressure and sugar read from Health Connect or
 * Apple Health by the mobile app. Always the account holder's own data.
 *
 * The app sends whole India days. A day that is sent again replaces what the
 * phone sent for it before, so repeating a batch changes nothing.
 */

export const PHONE_PLATFORMS = ["health_connect", "apple_health"] as const;
const DAYS_PER_BATCH = 10;
const WORKOUTS_PER_DAY = 20;
const READINGS_PER_DAY = 50;
const SKIP_IDS = 500;
const MINUTE = 60_000;
/** What the app may call a workout. The page shows these in the person's language. */
const WORKOUT_NAMES = ["Walk", "Run", "Cycle", "Yoga", "Gym", "Swim", "Dance", "Sport", "Workout"];

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

type Link = { platform: string; kinds: string[]; connectedAt: Date; lastSyncAt: Date | null };
const dto = (l: Link) => ({
  platform: l.platform,
  kinds: l.kinds as PhoneKind[],
  connectedAt: l.connectedAt.toISOString(),
  lastSyncAt: l.lastSyncAt?.toISOString() ?? null,
});

export type PhoneHealthView = {
  /** False while an admin keeps phone sync off. Stopping and deleting still work then. */
  enabled: boolean;
  link: ReturnType<typeof dto> | null;
  /** True when something the phone sent is kept here. */
  hasData: boolean;
};

export async function phoneHealthView(db: PrismaClient, userId: string): Promise<PhoneHealthView> {
  const phone = { userId, source: { not: "manual" } };
  const [cfg, link, ...rows] = await Promise.all([
    getActivityConfig(db),
    db.phoneHealthLink.findUnique({ where: { userId } }),
    db.activityDay.findFirst({
      where: { userId, OR: [{ source: { not: "manual" } }, { sleepMinutes: { not: null } }, { restingPulse: { not: null } }] },
      select: { id: true },
    }),
    db.activitySession.findFirst({ where: phone, select: { id: true } }),
    db.heartRateHour.findFirst({ where: { userId }, select: { hour: true } }),
    db.vitalReading.findFirst({ where: { ownerUserId: userId, source: { not: null } }, select: { id: true } }),
  ]);
  return { enabled: cfg.enabled && cfg.phone, link: link ? dto(link) : null, hasData: rows.some(Boolean) };
}

async function needOn(db: PrismaClient) {
  const cfg = await getActivityConfig(db);
  if (!cfg.enabled || !cfg.phone) fail("NOT_FOUND", "Not found.", 404);
}

const OTHER_PHONE = "Another phone is connected. Disconnect it first.";
const text = (v: unknown, max: number) => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);

/** Connects this phone, or changes what it may read. */
export async function connectPhone(db: PrismaClient, userId: string, raw: Record<string, unknown>) {
  await needOn(db);
  const platform = PHONE_PLATFORMS.find((p) => p === raw.platform);
  const deviceId = text(raw.deviceId, 100);
  if (!platform || !deviceId) fail("VALIDATION_ERROR", "Connect from the DoctorX app on your phone.");
  const kinds = Array.isArray(raw.kinds) ? PHONE_KINDS.filter((k) => (raw.kinds as unknown[]).includes(k)) : [];
  if (!kinds.length) fail("VALIDATION_ERROR", "Choose at least one thing to read.");
  const old = await db.phoneHealthLink.findUnique({ where: { userId } });
  if (old && old.deviceId !== deviceId) fail("CONFLICT", OTHER_PHONE, 409);
  const link = await db.phoneHealthLink.upsert({
    where: { userId },
    create: { userId, platform, deviceId, kinds },
    update: { platform, kinds },
  });
  return dto(link);
}

/** Stops the sync. With `data`, also deletes everything the phone sent. Works while the tracker is off. */
export async function disconnectPhone(db: PrismaClient, userId: string, data: boolean) {
  await db.$transaction(async (tx) => {
    await tx.phoneHealthLink.deleteMany({ where: { userId } });
    if (!data) return;
    await tx.activityDay.deleteMany({ where: { userId, source: { not: "manual" } } });
    await tx.activityDay.updateMany({ where: { userId }, data: { sleepMinutes: null, restingPulse: null } });
    await tx.activityDay.deleteMany({ where: { userId, steps: null, distanceM: null, calories: null } });
    await tx.activitySession.deleteMany({ where: { userId, source: { not: "manual" } } });
    await tx.heartRateHour.deleteMany({ where: { userId } });
    await tx.vitalReading.deleteMany({ where: { ownerUserId: userId, source: { not: null } } });
  });
  return { ok: true as const };
}

/** Remembers a synced item the person removed, so the next sync does not bring it back. */
export async function forgetPhoneItem(db: PrismaClient, userId: string, externalId: string | null) {
  if (!externalId) return;
  const link = await db.phoneHealthLink.findUnique({ where: { userId }, select: { skipIds: true } });
  if (!link) return;
  const skipIds = [...link.skipIds.filter((id) => id !== externalId), externalId].slice(-SKIP_IDS);
  await db.phoneHealthLink.update({ where: { userId }, data: { skipIds } });
}

/* ---------------- Sync ---------------- */

/** A number the phone sent, or null when it is missing or cannot be right. One bad value never stops a batch. */
function sane(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
}
const rows = (v: unknown): Array<Record<string, unknown>> | null =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object") : null;
const moment = (v: unknown): number => (typeof v === "string" ? Date.parse(v) : NaN);

function cleanWorkouts(list: Array<Record<string, unknown>>, date: string, skip: Set<string>, now: Date) {
  const good = list.flatMap((w) => {
    const id = text(w.id, 200);
    const a = moment(w.start);
    const b = moment(w.end);
    if (!id || skip.has(id) || !(b - a >= MINUTE) || b - a > 600 * MINUTE || b > now.getTime() + 5 * MINUTE) return [];
    const start = new Date(a).toISOString();
    if (istDayOf(start) !== date) return [];
    return [{ id, start, end: new Date(b).toISOString(), kind: WORKOUT_NAMES.find((n) => n === w.kind) ?? "Workout" }];
  });
  const unique = [...new Map(good.map((w) => [w.id, w])).values()];
  return dropRepeatedWorkouts(unique)
    .slice(0, WORKOUTS_PER_DAY)
    .map((w) => ({ ...w, minutes: Math.round((Date.parse(w.end) - Date.parse(w.start)) / MINUTE) }));
}

function cleanReadings(list: Array<Record<string, unknown>>, date: string, kinds: string[], skip: Set<string>, now: Date) {
  const good = list.flatMap((r) => {
    const id = text(r.id, 200);
    const type = (["weight", "bp", "sugar"] as const).find((t) => t === r.type);
    const at = moment(r.takenAt);
    if (!id || skip.has(id) || !type || !kinds.includes(type) || Number.isNaN(at) || at > now.getTime() + 5 * MINUTE) return [];
    if (istDayOf(new Date(at)) !== date) return [];
    const value = sane(r.value, VITAL_TYPES[type].min, VITAL_TYPES[type].max);
    const value2 = type === "bp" ? sane(r.value2, 20, 180) : null;
    if (value == null || (type === "bp" && (value2 == null || value2 >= value))) return [];
    const context = type === "sugar" ? (["fasting", "after_meal", "random"].find((c) => c === r.context) ?? null) : null;
    return [
      { id, type, value: Math.round(value * 10) / 10, value2: value2 == null ? null : Math.round(value2), context, takenAt: new Date(at) },
    ];
  });
  return [...new Map(good.map((r) => [r.id, r])).values()].slice(0, READINGS_PER_DAY);
}

/** `{ deviceId, days: PhoneDay[] }`, at most 10 days. See PhoneDay in @docbook/validation. */
export async function syncPhoneDays(db: PrismaClient, userId: string, raw: Record<string, unknown>, now = new Date()) {
  await needOn(db);
  const days = rows(raw.days);
  if (!days || days.length > DAYS_PER_BATCH) fail("VALIDATION_ERROR", `Send up to ${DAYS_PER_BATCH} days at a time.`);
  const today = istDateString(now);
  const first = istDateString(now, -ACTIVITY_BACK_DAYS);
  for (const d of days) {
    const date = String(d.date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || shiftDay(date, 0) !== date || date < first || date > today)
      fail("VALIDATION_ERROR", "One of the days is not a date in the last 90 days.");
  }

  return db.$transaction(
    async (tx) => {
      // One sync at a time per person; the second one waits and then changes nothing.
      const [link] = await tx.$queryRaw<Array<{ platform: string; deviceId: string; kinds: string[]; skipIds: string[] }>>(
        Prisma.sql`SELECT "platform", "deviceId", "kinds", "skipIds" FROM "phone_health_link" WHERE "userId" = ${userId} FOR UPDATE`,
      );
      if (!link) fail("NOT_CONNECTED", "This phone is not connected.", 409);
      if (link.deviceId !== raw.deviceId) fail("CONFLICT", OTHER_PHONE, 409);
      const on = (k: PhoneKind) => link.kinds.includes(k);
      const source = link.platform;
      const skip = new Set(link.skipIds);

      for (const d of days) {
        const date = String(d.date);
        const day = dateOnly(date);

        // Totals: only what the phone sent is written, so a typed distance stays when the phone counts steps alone.
        const steps = on("steps") ? sane(d.steps, 1, 100_000) : null;
        const km = on("distance") ? sane(d.distanceKm, 0.001, 200) : null;
        const kcal = on("calories") ? sane(d.calories, 1, 10_000) : null;
        const sleep = on("sleep") ? sane(d.sleepMinutes, 1, 1440) : null;
        const resting = on("resting") ? sane(d.restingPulse, 20, 250) : null;
        const totals = {
          ...(steps == null ? {} : { steps: Math.round(steps) }),
          ...(km == null ? {} : { distanceM: Math.round(km * 1000) }),
          ...(kcal == null ? {} : { calories: Math.round(kcal) }),
        };
        const data = {
          ...totals,
          ...(Object.keys(totals).length ? { source } : {}),
          ...(sleep == null ? {} : { sleepMinutes: Math.round(sleep) }),
          ...(resting == null ? {} : { restingPulse: Math.round(resting) }),
        };
        if (Object.keys(data).length)
          await tx.activityDay.upsert({
            where: { personKey_date: { personKey: userId, date: day } },
            create: { userId, personKey: userId, date: day, ...data },
            update: data,
          });

        const heart = on("heart") ? rows(d.heart) : null;
        if (heart) {
          const hours = new Map<number, { hour: number; low: number; avg: number; high: number }>();
          for (const h of heart) {
            const hour = sane(h.hour, 0, 23);
            const low = sane(h.low, 20, 250);
            const avg = sane(h.avg, 20, 250);
            const high = sane(h.high, 20, 250);
            if (hour == null || low == null || avg == null || high == null || low > avg || avg > high) continue;
            hours.set(Math.floor(hour), { hour: Math.floor(hour), low: Math.round(low), avg: Math.round(avg), high: Math.round(high) });
          }
          await tx.heartRateHour.deleteMany({ where: { userId, date: day } });
          if (hours.size) await tx.heartRateHour.createMany({ data: [...hours.values()].map((h) => ({ userId, date: day, ...h })) });
        }

        const workouts = on("workouts") ? rows(d.workouts) : null;
        if (workouts) await saveWorkouts(tx, userId, date, source, cleanWorkouts(workouts, date, skip, now));

        const readings = rows(d.readings);
        const kinds = PHONE_READING_KINDS.filter(on);
        if (readings && kinds.length) await saveReadings(tx, userId, date, source, kinds, cleanReadings(readings, date, kinds, skip, now));
      }

      // The app sends the oldest days first. Only the batch with today ends a sync, so one that stopped half way starts over.
      if (days.some((d) => d.date === today)) await tx.phoneHealthLink.update({ where: { userId }, data: { lastSyncAt: now } });
      return { days: days.length };
    },
    { timeout: 20_000 },
  );
}

type Tx = Prisma.TransactionClient;

async function saveWorkouts(tx: Tx, userId: string, date: string, source: string, list: ReturnType<typeof cleanWorkouts>) {
  const day = dateOnly(date);
  await tx.activitySession.deleteMany({
    where: { userId, personKey: userId, date: day, source: { not: "manual" }, externalId: { notIn: list.map((w) => w.id) } },
  });
  const typed = await tx.activitySession.findMany({
    where: { personKey: userId, date: day, source: "manual" },
    select: { id: true, kind: true, minutes: true, effort: true },
  });
  for (const w of list) {
    // The same workout typed by hand: same kind, about the same length. The phone's one takes its place and keeps the effort.
    const at = typed.findIndex(
      (t) => t.kind.toLowerCase() === w.kind.toLowerCase() && Math.abs(t.minutes - w.minutes) <= Math.max(5, w.minutes / 4),
    );
    const twin = at < 0 ? null : typed.splice(at, 1)[0]!;
    if (twin) await tx.activitySession.delete({ where: { id: twin.id } });
    const data = { date: day, kind: w.kind, minutes: w.minutes, startAt: new Date(w.start), source };
    await tx.activitySession.upsert({
      where: { userId_externalId: { userId, externalId: w.id } },
      create: { userId, personKey: userId, externalId: w.id, effort: twin?.effort ?? null, ...data },
      update: { ...data, ...(twin ? { effort: twin.effort } : {}) },
    });
  }
}

async function saveReadings(
  tx: Tx,
  userId: string,
  date: string,
  source: string,
  kinds: readonly string[],
  list: ReturnType<typeof cleanReadings>,
) {
  const range = { gte: istDayStart(date), lt: istDayStart(shiftDay(date, 1)) };
  const mine = { ownerUserId: userId, type: { in: [...kinds] }, takenAt: range };
  await tx.vitalReading.deleteMany({ where: { ...mine, source: { not: null }, externalId: { notIn: list.map((r) => r.id) } } });
  const there = await tx.vitalReading.findMany({
    where: { ...mine, familyMemberId: null },
    select: { type: true, value: true, value2: true, takenAt: true, externalId: true },
  });
  for (const r of list) {
    const data = { type: r.type, value: r.value, value2: r.value2, context: r.context, takenAt: r.takenAt, source };
    if (!there.some((x) => x.externalId === r.id)) {
      // Typed by hand, or written by a second app, within half an hour: already here.
      const same = there.some(
        (x) =>
          x.type === r.type &&
          Math.abs(x.value - r.value) < 0.05 &&
          (x.value2 ?? null) === r.value2 &&
          Math.abs(x.takenAt.getTime() - r.takenAt.getTime()) <= 30 * MINUTE,
      );
      if (same) continue;
      there.push({ ...data, externalId: r.id });
    }
    await tx.vitalReading.upsert({
      where: { ownerUserId_externalId: { ownerUserId: userId, externalId: r.id } },
      create: { ownerUserId: userId, externalId: r.id, ...data },
      update: data,
    });
  }
}
