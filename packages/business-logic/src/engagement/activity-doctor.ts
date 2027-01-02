import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getActivityConfig, readActivityDays, summariseActivity } from "./activity";
import { dateOnly, istDateString, istMinuteOfDay } from "./dates";
import { notifyUser } from "./inbox";
import { rateReadings, sugarReadingsOf } from "./sugar";

/**
 * Health tracker, phase 3: a weekly summary for a doctor the person chose, a
 * target from that doctor, and a gentle note when the resting heart rate is
 * up. It is not monitoring: nobody is alerted, and the page says so.
 */

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

/** A visit that counts as "my doctor" or "my patient": booked and not dropped. */
const SEEN: Prisma.AppointmentWhereInput = { status: { notIn: ["HELD", "EXPIRED", "CANCELLED"] } };
const nameOf = (d: { displayName: string | null; user: { name: string } }) => d.displayName?.trim() || d.user.name;
/** The account holder books as themselves or through their own family row. */
const OWN: Prisma.AppointmentWhereInput = { OR: [{ familyMemberId: null }, { familyMember: { relationship: "SELF" } }] };

export type ActivityTarget = { steps: number | null; active: number | null; note: string | null; setAt: string };
type TargetRow = { targetSteps: number | null; targetActive: number | null; targetNote: string | null; targetSetAt: Date | null };
const targetOf = (r: TargetRow | null | undefined): ActivityTarget | null =>
  r?.targetSetAt ? { steps: r.targetSteps, active: r.targetActive, note: r.targetNote, setAt: r.targetSetAt.toISOString() } : null;

// ---------- The person ----------

/** Doctors the person has seen, most recent first, with sharing and target. */
export async function activityDoctors(db: PrismaClient, userId: string) {
  const [visits, rows] = await Promise.all([
    db.appointment.groupBy({
      by: ["doctorProfileId"],
      where: { patientUserId: userId, ...SEEN, ...OWN },
      _max: { startsAt: true },
      orderBy: { _max: { startsAt: "desc" } },
      take: 30,
    }),
    db.activityDoctor.findMany({ where: { userId } }),
  ]);
  const byId = new Map(rows.map((r) => [r.doctorProfileId, r]));
  // Someone already shared with always shows, so it can be turned off.
  const ids = [
    ...new Set([...visits.map((v) => v.doctorProfileId), ...rows.filter((r) => r.sharedAt || r.targetSetAt).map((r) => r.doctorProfileId)]),
  ];
  const doctors = new Map(
    (
      await db.doctorProfile.findMany({
        where: { id: { in: ids } },
        select: { id: true, displayName: true, user: { select: { name: true } } },
      })
    ).map((d) => [d.id, nameOf(d)]),
  );
  return ids
    .filter((id) => doctors.has(id))
    .map((id) => ({ id, name: doctors.get(id)!, sharing: byId.get(id)?.sharedAt != null, target: targetOf(byId.get(id)) }));
}
export type ActivityDoctorRow = Awaited<ReturnType<typeof activityDoctors>>[number];

/** `{ doctorId, share }`. Turning it off always works, even while the tracker is off. */
export async function shareActivity(db: PrismaClient, userId: string, raw: { doctorId?: unknown; share?: unknown }, now = new Date()) {
  const doctorProfileId = String(raw.doctorId ?? "");
  if (typeof raw.share !== "boolean") fail("VALIDATION_ERROR", "Choose on or off.");
  if (!raw.share) {
    await db.activityDoctor.updateMany({ where: { userId, doctorProfileId }, data: { sharedAt: null } });
    return { sharing: false };
  }
  if (!(await getActivityConfig(db)).enabled) fail("NOT_FOUND", "Not found.", 404);
  const seen = await db.appointment.findFirst({ where: { patientUserId: userId, doctorProfileId, ...SEEN, ...OWN }, select: { id: true } });
  if (!seen) fail("NOT_FOUND", "You can share with a doctor you have booked.", 404);
  await db.activityDoctor.upsert({
    where: { userId_doctorProfileId: { userId, doctorProfileId } },
    create: { userId, doctorProfileId, sharedAt: now },
    update: { sharedAt: now },
  });
  return { sharing: true };
}

const NO_TARGET = { targetSteps: null, targetActive: null, targetNote: null, targetSetAt: null };

/** The person takes a doctor's target off their page. */
export async function dropActivityTarget(db: PrismaClient, userId: string, doctorProfileId: string) {
  await db.activityDoctor.updateMany({ where: { userId, doctorProfileId }, data: NO_TARGET });
  return { ok: true as const };
}

// ---------- The doctor ----------

const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const round1 = (n: number | null) => (n == null ? null : Math.round(n * 10) / 10);

/** The seven whole days before `at`, and the seven before those. */
async function weekOf(db: PrismaClient, userId: string, at: Date) {
  const to = istDateString(at, -1);
  const from = istDateString(at, -7);
  const [all, plan, readings] = await Promise.all([
    readActivityDays(db, userId, istDateString(at, -14), to),
    db.sugarPlan.findUnique({ where: { userId } }),
    sugarReadingsOf(db, userId, new Date(`${from}T00:00:00+05:30`), new Date(Date.parse(`${istDateString(at)}T00:00:00+05:30`) - 1)),
  ]);
  const half = (inWeek: (d: string) => boolean) => {
    const night = (type: string) => avg(all.night.filter((n) => n.type === type && inWeek(n.date)).map((n) => n.value));
    const resting = night("resting");
    return {
      ...summariseActivity(all.points.filter((p) => inWeek(p.date))),
      resting: resting == null ? null : Math.round(resting),
      sleepHours: round1(night("sleep")),
    };
  };
  // Sugar and blood pressure are judged only against saved targets (Steady sugar), never a guess.
  const rated = plan?.status === "active" ? rateReadings(readings, plan) : null;
  return {
    from,
    to,
    week: half((d) => d >= from),
    before: half((d) => d < from),
    readings: rated?.length
      ? {
          total: rated.length,
          outside: rated.filter((r) => r.level !== "in").length,
          targets: plan!.targetsByDoctorId ? ("doctor" as const) : ("patient" as const),
        }
      : null,
  };
}
export type ActivityWeek = Awaited<ReturnType<typeof weekOf>>;

async function doctorAndPatient(db: PrismaClient, doctorUserId: string, key: string) {
  const [userId, member] = key.split(":");
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true, displayName: true, user: { select: { name: true } } },
  });
  if (!doctor) fail("FORBIDDEN", "Doctors only.", 403);
  if (!userId) fail("NOT_FOUND", "Patient not found.", 404);
  if (member) {
    const m = await db.patientFamilyMember.findFirst({ where: { id: member, patientProfile: { userId } }, select: { relationship: true } });
    // The tracker is shared by the account holder only, for themselves.
    if (m?.relationship !== "SELF") return null;
  }
  const seen = await db.appointment.findFirst({
    where: { doctorProfileId: doctor.id, patientUserId: userId, ...SEEN, ...OWN },
    select: { id: true },
  });
  if (!seen) fail("NOT_FOUND", "Patient not found.", 404);
  return { userId, doctorProfileId: doctor.id, doctorName: nameOf(doctor) };
}

async function canSetTarget(db: PrismaClient, userId: string, needsPlan: boolean, now: Date) {
  if (!needsPlan) return true;
  const sub = await db.carePlanSubscription.findFirst({
    where: { userId, status: { in: ["ACTIVE", "CANCELLED"] }, currentPeriodEnd: { gt: now } },
    select: { id: true },
  });
  return sub != null;
}

/** The card on the doctor's patient page. Null when the tracker is off or the file is a family member's. */
export async function doctorActivity(db: PrismaClient, doctorUserId: string, key: string, now = new Date()) {
  const cfg = await getActivityConfig(db);
  if (!cfg.enabled) return null;
  const who = await doctorAndPatient(db, doctorUserId, key);
  if (!who) return null;
  const row = await db.activityDoctor.findUnique({
    where: { userId_doctorProfileId: { userId: who.userId, doctorProfileId: who.doctorProfileId } },
  });
  return {
    sharing: row?.sharedAt != null,
    summary: row?.sharedAt ? await weekOf(db, who.userId, now) : null,
    target: targetOf(row),
    canSetTarget: await canSetTarget(db, who.userId, cfg.targetNeedsPlan, now),
  };
}
export type DoctorActivity = NonNullable<Awaited<ReturnType<typeof doctorActivity>>>;

const whole = (v: unknown, lo: number, hi: number, message: string) => {
  if (v == null || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < lo || n > hi) fail("VALIDATION_ERROR", message);
  return n;
};

/** `{ steps?, active?, note? }`. Both numbers empty takes the target away. The patient gets a notice that names the doctor. */
export async function setActivityTarget(
  db: PrismaClient,
  doctorUserId: string,
  key: string,
  raw: { steps?: unknown; active?: unknown; note?: unknown },
  now = new Date(),
) {
  const cfg = await getActivityConfig(db);
  const who = cfg.enabled ? await doctorAndPatient(db, doctorUserId, key) : null;
  if (!who) fail("NOT_FOUND", "Not found.", 404);
  const steps = whole(raw.steps, 1000, 40_000, "Steps a day should be 1,000 to 40,000.");
  const active = whole(raw.active, 10, 2000, "Active minutes a week should be 10 to 2,000.");
  const note = typeof raw.note === "string" ? raw.note.trim() : "";
  if (note.length > 200) fail("VALIDATION_ERROR", "Keep the note under 200 letters.");
  const id = { userId: who.userId, doctorProfileId: who.doctorProfileId };
  if (steps == null && active == null) {
    if (note) fail("VALIDATION_ERROR", "Enter steps a day, active minutes a week, or both.");
    await db.activityDoctor.updateMany({ where: id, data: NO_TARGET });
    return { target: null };
  }
  if (!(await canSetTarget(db, who.userId, cfg.targetNeedsPlan, now)))
    fail("CARE_PLAN_NEEDED", "Targets are part of a care plan. This patient has none.", 403);
  const data = { targetSteps: steps, targetActive: active, targetNote: note || null, targetSetAt: now };
  const row = await db.activityDoctor.upsert({ where: { userId_doctorProfileId: id }, create: { ...id, ...data }, update: data });
  const parts = [steps && `${steps.toLocaleString("en-IN")} steps a day`, active && `${active} active minutes a week`].filter(Boolean);
  await notifyUser(db, {
    userId: who.userId,
    kind: "health",
    title: "New activity target",
    body: `${who.doctorName} suggests ${parts.join(" and ")}.`,
    href: "/patient/activity",
  }).catch(() => null);
  return { target: targetOf(row) };
}

/** Pure: one line for the pre-visit summary, or null when the week is empty. */
export function activityLine(a: ActivityWeek): { text: string; warn: boolean } | null {
  const { week, before } = a;
  const bits: string[] = [];
  if (week.avgSteps != null) {
    const d = before.avgSteps == null ? null : week.avgSteps - before.avgSteps;
    bits.push(
      `${week.avgSteps.toLocaleString("en-IN")} steps a day${d ? ` (${Math.abs(d).toLocaleString("en-IN")} ${d > 0 ? "more" : "fewer"} than the week before)` : ""}`,
    );
  }
  if (week.activeDays) bits.push(`active ${week.activeDays} of 7 days`);
  if (week.resting != null) bits.push(`resting heart rate ${week.resting} bpm`);
  if (week.sleepHours != null) bits.push(`sleep ${week.sleepHours} h`);
  if (a.readings) bits.push(`${a.readings.outside} of ${a.readings.total} readings outside targets`);
  return bits.length ? { text: `Activity, last 7 days: ${bits.join("; ")}`, warn: (a.readings?.outside ?? 0) > 0 } : null;
}

/** For the pre-visit summary: only while the patient shares with this doctor. */
export async function activityForVisit(
  db: PrismaClient,
  v: { doctorProfileId: string; patientUserId: string; startsAt: Date },
  now = new Date(),
) {
  if (!(await getActivityConfig(db)).enabled) return null;
  const row = await db.activityDoctor.findFirst({
    where: { userId: v.patientUserId, doctorProfileId: v.doctorProfileId, sharedAt: { not: null } },
    select: { userId: true },
  });
  return row ? activityLine(await weekOf(db, v.patientUserId, v.startsAt < now ? v.startsAt : now)) : null;
}

// ---------- The gentle note ----------

/** Beats a minute above the person's own usual before anything is said. */
const PULSE_RISE = 8;

/** Pure: is this week's resting heart rate clearly above the four weeks before? Too few days says no. */
export function restingIsUp(days: Array<{ date: string; value: number }>, today: string): boolean {
  const weekFrom = new Date(Date.parse(`${today}T00:00:00Z`) - 6 * 86_400_000).toISOString().slice(0, 10);
  const week = days.filter((d) => d.date >= weekFrom).map((d) => d.value);
  const usual = days.filter((d) => d.date < weekFrom).map((d) => d.value);
  return week.length >= 3 && usual.length >= 10 && avg(week)! - avg(usual)! >= PULSE_RISE;
}

async function restingDays(db: PrismaClient, userIds: string[], now: Date) {
  const rows = await db.activityDay.findMany({
    where: { personKey: { in: userIds }, restingPulse: { not: null }, date: { gte: dateOnly(istDateString(now, -34)) } },
    select: { personKey: true, date: true, restingPulse: true },
  });
  const out = new Map<string, Array<{ date: string; value: number }>>();
  for (const r of rows)
    out.set(r.personKey, [...(out.get(r.personKey) ?? []), { date: r.date.toISOString().slice(0, 10), value: r.restingPulse! }]);
  return out;
}

/** For the person's own Activity page. */
export async function restingPulseUp(db: PrismaClient, userId: string, now = new Date()) {
  return restingIsUp((await restingDays(db, [userId], now)).get(userId) ?? [], istDateString(now));
}

/** Once in seven days at most, in the day, to the person only. */
export async function sendPulseNotes(db: PrismaClient, now = new Date()) {
  const minute = istMinuteOfDay(now);
  if (minute < 10 * 60 || minute > 19 * 60 || !(await getActivityConfig(db)).enabled) return { pulseNotes: 0 };
  const today = istDateString(now);
  const recent = await db.activityDay.findMany({
    where: { restingPulse: { not: null }, familyMemberId: null, date: { gte: dateOnly(istDateString(now, -6)) } },
    distinct: ["userId"],
    select: { userId: true },
    take: 5000,
  });
  const told = new Set(
    (
      await db.patientMoment.findMany({
        where: {
          key: { startsWith: "pulse:" },
          createdAt: { gt: new Date(now.getTime() - 7 * 86_400_000) },
          userId: { in: recent.map((r) => r.userId) },
        },
        select: { userId: true },
      })
    ).map((m) => m.userId),
  );
  const days = await restingDays(
    db,
    recent.map((r) => r.userId).filter((id) => !told.has(id)),
    now,
  );
  let sent = 0;
  for (const [userId, list] of days) {
    if (!restingIsUp(list, today)) continue;
    const r = await db.patientMoment.createMany({
      data: [{ userId, key: `pulse:${today}`, notifiedAt: now, createdAt: now }],
      skipDuplicates: true,
    });
    if (!r.count) continue;
    await notifyUser(db, {
      userId,
      kind: "health",
      title: "Your resting heart rate this week",
      body: "It is higher than usual for you. Tell your doctor if you feel unwell.",
      href: "/patient/activity",
    }).catch(() => null);
    sent++;
  }
  return { pulseNotes: sent };
}
