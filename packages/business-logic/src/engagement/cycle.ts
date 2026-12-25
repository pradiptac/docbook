import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { istDateString } from "./dates";

/**
 * Plan F2: a private period tracker. Predictions come from her own logged
 * cycles; anything unusual is pointed to a gynaecologist in plain words. It
 * is not a method of contraception, and the page says so.
 */

const DAY = 86_400_000;
export const DEFAULT_CYCLE_DAYS = 28;
export const DEFAULT_PERIOD_DAYS = 5;
/** Cycles used for the averages. */
const RECENT = 6;

export const PERIOD_FLOWS = ["light", "medium", "heavy"] as const;
export const PERIOD_SYMPTOMS = [
  "cramps",
  "headache",
  "bloating",
  "mood changes",
  "tiredness",
  "back pain",
  "tender breasts",
  "acne",
] as const;

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, n: number) {
  return new Date(d.getTime() + n * DAY);
}

function daysBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / DAY);
}

type Log = { startOn: Date; endOn: Date | null };

/**
 * Averages, the next period, a fertile-window estimate and plain notes,
 * from logs sorted oldest first. Cycle gaps over 60 days are treated as
 * missing logs and left out of the average.
 */
export function cycleSummary(logs: Log[], today: Date) {
  const starts = logs.map((l) => l.startOn);
  const gaps: number[] = [];
  for (let i = 1; i < starts.length; i++)
    gaps.push(daysBetween(starts[i - 1]!, starts[i]!));
  const recentGaps = gaps.filter((g) => g >= 15 && g <= 60).slice(-RECENT);
  const lengths = logs
    .filter((l) => l.endOn)
    .map((l) => daysBetween(l.startOn, l.endOn!) + 1)
    .slice(-RECENT);
  const avg = (xs: number[], fallback: number) =>
    xs.length
      ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)
      : fallback;
  const cycleDays = avg(recentGaps, DEFAULT_CYCLE_DAYS);
  const periodDays = avg(lengths, DEFAULT_PERIOD_DAYS);
  const last = starts[starts.length - 1] ?? null;

  let nextStart: Date | null = null;
  let lateDays = 0;
  let cycleDay: number | null = null;
  if (last) {
    nextStart = addDays(last, cycleDays);
    cycleDay = daysBetween(last, today) + 1;
    if (nextStart.getTime() < today.getTime())
      lateDays = daysBetween(nextStart, today);
  }
  const reliable = recentGaps.length >= 2;
  const ovulation =
    nextStart && reliable && lateDays === 0 ? addDays(nextStart, -14) : null;

  const notes: string[] = [];
  if (recentGaps.some((g) => g < 21 || g > 35))
    notes.push("Some cycles were shorter than 21 days or longer than 35 days.");
  if (
    recentGaps.length >= 3 &&
    Math.max(...recentGaps) - Math.min(...recentGaps) > 9
  ) {
    notes.push(
      "Your cycle length changes by more than 9 days from month to month.",
    );
  }
  if (lengths.some((n) => n > 7))
    notes.push("A period lasted more than 7 days.");
  if (lateDays > 7)
    notes.push(`Your period is ${lateDays} days later than expected.`);

  return {
    cycleDays,
    periodDays,
    cyclesCounted: recentGaps.length,
    reliable,
    lastStart: last ? iso(last) : null,
    cycleDay,
    nextStart: nextStart ? iso(nextStart) : null,
    lateDays,
    upcoming: nextStart
      ? [0, 1, 2].map((k) => iso(addDays(nextStart!, k * cycleDays)))
      : [],
    fertileWindow: ovulation
      ? {
          from: iso(addDays(ovulation, -5)),
          to: iso(addDays(ovulation, 1)),
          ovulation: iso(ovulation),
        }
      : null,
    notes,
    shortest: recentGaps.length ? Math.min(...recentGaps) : null,
    longest: recentGaps.length ? Math.max(...recentGaps) : null,
  };
}

function today(now: Date) {
  return new Date(`${istDateString(now)}T00:00:00Z`);
}

function readDay(raw: unknown, what: string): Date {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `Use a valid ${what}.`,
      400,
    );
  const d = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(d.getTime()))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `Use a valid ${what}.`,
      400,
    );
  return d;
}

async function build(db: PrismaClient, userId: string, now: Date) {
  const [rows, settings] = await Promise.all([
    db.periodLog.findMany({
      where: { ownerUserId: userId },
      orderBy: { startOn: "asc" },
      take: 120,
    }),
    db.cycleSettings.findUnique({ where: { ownerUserId: userId } }),
  ]);
  return {
    summary: cycleSummary(rows, today(now)),
    logs: rows
      .slice()
      .reverse()
      .slice(0, 24)
      .map((r) => ({
        id: r.id,
        startOn: iso(r.startOn),
        endOn: r.endOn ? iso(r.endOn) : null,
        days: r.endOn ? daysBetween(r.startOn, r.endOn) + 1 : null,
        flow: r.flow,
        symptoms: r.symptoms,
        note: r.note,
      })),
    shareWithDoctors: settings?.shareWithDoctors ?? false,
    flows: PERIOD_FLOWS,
    symptoms: PERIOD_SYMPTOMS,
  };
}

export type CycleView = Awaited<ReturnType<typeof build>>;

export async function getCycle(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  return build(db, userId, now);
}

type PeriodInput = {
  startOn?: unknown;
  endOn?: unknown;
  flow?: unknown;
  symptoms?: unknown;
  note?: unknown;
};

function readPeriod(
  input: PeriodInput,
  now: Date,
  prev?: { startOn: Date; endOn: Date | null },
) {
  const startOn =
    input.startOn !== undefined
      ? readDay(input.startOn, "start date")
      : prev!.startOn;
  const endOn =
    input.endOn === undefined
      ? (prev?.endOn ?? null)
      : input.endOn === null || input.endOn === ""
        ? null
        : readDay(input.endOn, "end date");
  const t = today(now);
  if (startOn.getTime() > t.getTime())
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The start can't be in the future.",
      400,
    );
  if (endOn && endOn.getTime() < startOn.getTime())
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The end is before the start.",
      400,
    );
  if (endOn && endOn.getTime() > t.getTime())
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The end can't be in the future.",
      400,
    );
  if (endOn && daysBetween(startOn, endOn) > 14)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "A period of more than 15 days looks like a typo. Check the dates.",
      400,
    );
  const flow =
    input.flow === undefined
      ? undefined
      : (PERIOD_FLOWS as readonly string[]).includes(input.flow as string)
        ? (input.flow as string)
        : null;
  const symptoms =
    input.symptoms === undefined
      ? undefined
      : Array.isArray(input.symptoms)
        ? [
            ...new Set(
              input.symptoms.filter((s): s is string =>
                (PERIOD_SYMPTOMS as readonly string[]).includes(s),
              ),
            ),
          ]
        : [];
  const note =
    input.note === undefined
      ? undefined
      : typeof input.note === "string"
        ? input.note.trim().slice(0, 300) || null
        : null;
  return { startOn, endOn, flow, symptoms, note };
}

async function assertNoOverlap(
  db: PrismaClient,
  userId: string,
  startOn: Date,
  endOn: Date | null,
  exceptId?: string,
) {
  const near = await db.periodLog.findMany({
    where: {
      ownerUserId: userId,
      ...(exceptId ? { id: { not: exceptId } } : {}),
      startOn: {
        gte: addDays(startOn, -15),
        lte: addDays(endOn ?? startOn, 15),
      },
    },
  });
  const end = endOn ?? addDays(startOn, DEFAULT_PERIOD_DAYS - 1);
  for (const r of near) {
    const rEnd = r.endOn ?? addDays(r.startOn, DEFAULT_PERIOD_DAYS - 1);
    if (
      r.startOn.getTime() <= end.getTime() &&
      startOn.getTime() <= rEnd.getTime()
    ) {
      throw new AuthorizationError(
        "CONFLICT",
        `This overlaps the period logged from ${iso(r.startOn).split("-").reverse().join("/")}.`,
        409,
      );
    }
  }
}

export async function logPeriod(
  db: PrismaClient,
  userId: string,
  input: PeriodInput,
  now = new Date(),
) {
  if (input.startOn === undefined)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Enter the day your period started.",
      400,
    );
  const v = readPeriod(input, now);
  await assertNoOverlap(db, userId, v.startOn, v.endOn);
  await db.periodLog.create({
    data: {
      ownerUserId: userId,
      startOn: v.startOn,
      endOn: v.endOn,
      flow: v.flow ?? null,
      symptoms: v.symptoms ?? [],
      note: v.note ?? null,
    },
  });
  return build(db, userId, now);
}

export async function editPeriod(
  db: PrismaClient,
  userId: string,
  id: string,
  input: PeriodInput,
  now = new Date(),
) {
  const prev = await db.periodLog.findFirst({
    where: { id, ownerUserId: userId },
  });
  if (!prev)
    throw new AuthorizationError("NOT_FOUND", "Period not found.", 404);
  const v = readPeriod(input, now, prev);
  await assertNoOverlap(db, userId, v.startOn, v.endOn, prev.id);
  await db.periodLog.update({
    where: { id: prev.id },
    data: {
      startOn: v.startOn,
      endOn: v.endOn,
      ...(v.flow !== undefined ? { flow: v.flow } : {}),
      ...(v.symptoms !== undefined ? { symptoms: v.symptoms } : {}),
      ...(v.note !== undefined ? { note: v.note } : {}),
    },
  });
  return build(db, userId, now);
}

export async function removePeriod(
  db: PrismaClient,
  userId: string,
  id: string,
  now = new Date(),
) {
  const r = await db.periodLog.deleteMany({
    where: { id, ownerUserId: userId },
  });
  if (!r.count)
    throw new AuthorizationError("NOT_FOUND", "Period not found.", 404);
  return build(db, userId, now);
}

export async function setCycleSharing(
  db: PrismaClient,
  userId: string,
  share: unknown,
  now = new Date(),
) {
  if (typeof share !== "boolean")
    throw new AuthorizationError("VALIDATION_ERROR", "Choose on or off.", 400);
  await db.cycleSettings.upsert({
    where: { ownerUserId: userId },
    create: { ownerUserId: userId, shareWithDoctors: share },
    update: { shareWithDoctors: share },
  });
  return build(db, userId, now);
}

/**
 * The cycle summary for a doctor, only when she turned sharing on and the
 * doctor has a visit with her (not with a family member). Her own notes stay
 * private.
 */
export async function doctorCycle(
  db: PrismaClient,
  doctorUserId: string,
  patientKey: string,
  now = new Date(),
) {
  const [patientUserId, member] = patientKey.split(":");
  if (!patientUserId) return null;
  if (member) {
    const m = await db.patientFamilyMember.findUnique({
      where: { id: member },
      select: { relationship: true },
    });
    if (m?.relationship !== "SELF") return null;
  }
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true },
  });
  if (!doctor) throw new AuthorizationError("FORBIDDEN", "Doctors only.", 403);
  const seen = await db.appointment.findFirst({
    where: { doctorProfileId: doctor.id, patientUserId },
    select: { id: true },
  });
  if (!seen)
    throw new AuthorizationError("NOT_FOUND", "Patient not found.", 404);
  const settings = await db.cycleSettings.findUnique({
    where: { ownerUserId: patientUserId },
  });
  if (!settings?.shareWithDoctors) return null;
  const v = await build(db, patientUserId, now);
  if (!v.logs.length) return null;
  return {
    summary: v.summary,
    logs: v.logs.slice(0, 6).map(({ note: _note, ...rest }) => rest),
  };
}
