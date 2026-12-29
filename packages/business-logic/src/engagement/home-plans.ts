import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "./inbox";
import {
  certificateEnd,
  dayLabel,
  daysBetween,
  earnsCertificate,
  effectiveEnd,
  exAddDays,
  exIstDay,
  planEnd,
} from "./exercises";

export { certificateEnd, earnsCertificate, effectiveEnd };
import { dietDayState } from "./diet";

/**
 * Plan L3: follow-through for home exercise and diet plans. One place that
 * reads both kinds of plan for the weekly summary, the pre-visit brief, the
 * clinic view, gentle nudges, care points and the end certificate.
 */

export type HomePlanKind = "exercise" | "diet";

type AnyLog = {
  day: string;
  done?: string[];
  pain?: number | null;
  hurt?: boolean;
  meals?: string[];
  plate?: string[];
  water?: number;
  avoided?: boolean | null;
  weightKg?: number | null;
};

type AnyPlan = {
  id: string;
  kind: HomePlanKind;
  doctorProfileId: string;
  doctorUserId: string;
  patientUserId: string;
  familyMemberId: string | null;
  title: string;
  startsOn: string;
  weeks: number;
  daysPerWeek: number;
  status: string;
  updatedAt: Date;
  mealIds: string[];
  water: number;
  logs: AnyLog[];
};

const ids = (raw: unknown): string[] =>
  Array.isArray(raw)
    ? raw
        .map((x) =>
          x && typeof x === "object" ? (x as { id?: unknown }).id : null,
        )
        .filter((x): x is string => typeof x === "string")
    : [];

/** Pure: did the patient log anything for this plan on that day? */
export function dayLogged(
  p: { kind: HomePlanKind; mealIds: string[]; water: number },
  log: AnyLog | undefined,
): boolean {
  if (!log) return false;
  if (p.kind === "exercise") return (log.done ?? []).length > 0;
  return (
    dietDayState(
      {
        day: log.day,
        meals: log.meals ?? [],
        plate: log.plate ?? [],
        water: log.water ?? 0,
        avoided: log.avoided ?? null,
        weightKg: log.weightKg ?? null,
      },
      p.mealIds,
      p.water,
    ) !== "none"
  );
}

/** Days a week must be logged to count as a good week. */
export function weekNeed(p: { kind: HomePlanKind; daysPerWeek: number }) {
  return p.kind === "exercise" ? Math.min(5, p.daysPerWeek) : 5;
}

/**
 * Pure: plan weeks with enough logged days, and the day each one got there.
 * Used for care points (one award per good week).
 */
export function goodWeeks(
  p: {
    startsOn: string;
    weeks: number;
    kind: HomePlanKind;
    daysPerWeek: number;
  },
  loggedDays: string[],
  today: string,
): { index: number; day: string }[] {
  const need = weekNeed(p);
  const days = [...new Set(loggedDays)].filter((d) => d <= today).sort();
  const out: { index: number; day: string }[] = [];
  for (let w = 0; w < p.weeks; w++) {
    const from = exAddDays(p.startsOn, w * 7);
    const to = exAddDays(from, 6);
    const inWeek = days.filter((d) => d >= from && d <= to);
    if (inWeek.length >= need)
      out.push({ index: w + 1, day: inWeek[need - 1]! });
  }
  return out;
}

/** Pure: whole-number percent, or null when there is nothing to divide by. */
const pct = (n: number, of: number) =>
  of > 0 ? Math.round((n / of) * 100) : null;

/* ------------------------------------------------------------ loading */

async function loadPlans(
  db: PrismaClient,
  where: {
    patientUserId?: string;
    familyMemberId?: string | null;
    doctorProfileId?: { in: string[] };
    status?: string;
    updatedSince?: Date;
  },
  logsSince?: string,
): Promise<AnyPlan[]> {
  const base = {
    sentAt: { not: null },
    ...(where.patientUserId ? { patientUserId: where.patientUserId } : {}),
    ...(where.familyMemberId !== undefined
      ? { familyMemberId: where.familyMemberId }
      : {}),
    ...(where.doctorProfileId
      ? { doctorProfileId: where.doctorProfileId }
      : {}),
    ...(where.status
      ? { status: where.status }
      : where.updatedSince
        ? {
            OR: [
              { status: "active" },
              { updatedAt: { gte: where.updatedSince } },
            ],
          }
        : {}),
  };
  const logWhere = logsSince ? { day: { gte: logsSince } } : {};
  const [ex, diet] = await Promise.all([
    db.exercisePlan.findMany({
      where: base,
      include: { logs: { where: logWhere } },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    db.dietPlan.findMany({
      where: base,
      include: { logs: { where: logWhere } },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
  ]);
  return [
    ...ex.map((p) => ({
      id: p.id,
      kind: "exercise" as const,
      doctorProfileId: p.doctorProfileId,
      doctorUserId: p.doctorUserId,
      patientUserId: p.patientUserId,
      familyMemberId: p.familyMemberId,
      title: p.title,
      startsOn: p.startsOn,
      weeks: p.weeks,
      daysPerWeek: p.daysPerWeek,
      status: p.status,
      updatedAt: p.updatedAt,
      mealIds: [],
      water: 0,
      logs: p.logs,
    })),
    ...diet.map((p) => ({
      id: p.id,
      kind: "diet" as const,
      doctorProfileId: p.doctorProfileId,
      doctorUserId: p.doctorUserId,
      patientUserId: p.patientUserId,
      familyMemberId: p.familyMemberId,
      title: p.title,
      startsOn: p.startsOn,
      weeks: p.weeks,
      daysPerWeek: 7,
      status: p.status,
      updatedAt: p.updatedAt,
      mealIds: ids(p.meals),
      water: p.waterGlasses,
      logs: p.logs,
    })),
  ];
}

const loggedOf = (p: AnyPlan) =>
  p.logs.filter((l) => dayLogged(p, l)).map((l) => l.day);

const hrefFor = (kind: HomePlanKind, who: "patient" | "doctor") =>
  `/${who}/${kind === "exercise" ? "exercises" : "diet"}`;

/** Days of the plan inside [from, to], and how many of them were logged. */
function inRange(p: AnyPlan, from: string, to: string) {
  const end = effectiveEnd(p);
  const a = from > p.startsOn ? from : p.startsOn;
  const b = to < end ? to : end;
  if (b < a) return { days: 0, logged: 0 };
  const logged = new Set(loggedOf(p).filter((d) => d >= a && d <= b)).size;
  return { days: daysBetween(a, b) + 1, logged };
}

/* ------------------------------------------------------------ your week */

export type WeekHomePlan = {
  id: string;
  kind: HomePlanKind;
  title: string;
  href: string;
  logged: number;
  days: number;
  forName: string | null;
};

/** The patient's home plans that ran in [start, through], with days logged. */
export async function homePlansWeek(
  db: PrismaClient,
  userId: string,
  start: string,
  through: string,
): Promise<WeekHomePlan[]> {
  const plans = await loadPlans(
    db,
    { patientUserId: userId },
    exAddDays(start, -1),
  );
  const out = plans
    .map((p) => ({ p, r: inRange(p, start, through) }))
    .filter((x) => x.r.days > 0);
  const members = await memberNames(
    db,
    out.map((x) => x.p.familyMemberId),
  );
  return out.map(({ p, r }) => ({
    id: p.id,
    kind: p.kind,
    title: p.title,
    href: `${hrefFor(p.kind, "patient")}#${p.id}`,
    logged: r.logged,
    days: r.days,
    forName: p.familyMemberId ? (members.get(p.familyMemberId) ?? null) : null,
  }));
}

async function memberNames(db: PrismaClient, raw: (string | null)[]) {
  const list = [...new Set(raw.filter((x): x is string => !!x))];
  if (!list.length) return new Map<string, string>();
  const rows = await db.patientFamilyMember.findMany({
    where: { id: { in: list } },
    select: { id: true, fullName: true, relationship: true },
  });
  return new Map(
    rows
      .filter((r) => r.relationship !== "SELF")
      .map((r) => [r.id, r.fullName]),
  );
}

/* ------------------------------------------------------------ visit brief */

export type HomePlanBriefPoint = {
  tone: "info" | "warn" | "good";
  text: string;
  href?: string;
};

/**
 * Lines for the pre-visit brief: each home plan that ran in the two weeks
 * before the visit (or ended in the month before it), with how well it went.
 */
export async function homePlansForVisit(
  db: PrismaClient,
  appt: {
    doctorProfileId: string;
    patientUserId: string;
    familyMemberId: string | null;
    startsAt: Date;
  },
): Promise<HomePlanBriefPoint[]> {
  const visitDay = exIstDay(appt.startsAt);
  const from = exAddDays(visitDay, -14);
  const plans = (
    await loadPlans(
      db,
      {
        patientUserId: appt.patientUserId,
        familyMemberId: appt.familyMemberId,
      },
      exAddDays(visitDay, -60),
    )
  ).filter((p) => {
    const end = planEnd(p.startsOn, p.weeks);
    return p.startsOn < visitDay && end >= exAddDays(visitDay, -30);
  });
  const out: HomePlanBriefPoint[] = [];
  for (const p of plans.slice(0, 4)) {
    const end = planEnd(p.startsOn, p.weeks);
    const to = exAddDays(visitDay, -1);
    const windowFrom = end < from ? exAddDays(end, -13) : from;
    const r = inRange(p, windowFrom, to < end ? to : end);
    if (!r.days) continue;
    const share = r.logged / r.days;
    const bits = [
      `${r.logged} of ${r.days} days logged${r.days >= 14 ? " in the last 2 weeks" : ""}`,
    ];
    let warn = share < 0.5;
    const logs = p.logs
      .filter((l) => l.day >= windowFrom && l.day < visitDay)
      .sort((a, b) => a.day.localeCompare(b.day));
    if (p.kind === "exercise") {
      const pains = logs.filter((l) => l.pain != null).map((l) => l.pain!);
      if (pains.length)
        bits.push(
          pains.length > 1
            ? `pain ${pains[0]} → ${pains.at(-1)}/10`
            : `pain ${pains[0]}/10`,
        );
      const hurt = logs.filter((l) => l.hurt).length;
      if (hurt)
        bits.push(
          `said an exercise hurt on ${hurt} day${hurt === 1 ? "" : "s"}`,
        );
      if (hurt || (pains.at(-1) ?? 0) >= 7) warn = true;
    } else {
      const logged = logs.filter((l) => dayLogged(p, l));
      const mealShare = logged.length
        ? logged.reduce(
            (s, l) =>
              s +
              (l.meals ?? []).filter((m) => p.mealIds.includes(m)).length /
                Math.max(1, p.mealIds.length),
            0,
          ) / logged.length
        : null;
      if (mealShare != null) bits.push(`meals ${Math.round(mealShare * 100)}%`);
      if (logged.length) {
        const w =
          logged.reduce((s, l) => s + (l.water ?? 0), 0) / logged.length;
        bits.push(`water ${Math.round(w * 10) / 10} of ${p.water} glasses`);
      }
      const kept = logs.filter((l) => l.avoided === true).length;
      const slips = logs.filter((l) => l.avoided === false).length;
      if (kept || slips)
        bits.push(`kept off foods to avoid ${kept} of ${kept + slips} days`);
      const kg = logs.filter((l) => l.weightKg != null).map((l) => l.weightKg!);
      if (kg.length > 1) bits.push(`weight ${kg[0]} → ${kg.at(-1)} kg`);
    }
    const mine = p.doctorProfileId === appt.doctorProfileId;
    out.push({
      tone: warn ? "warn" : share >= 0.8 ? "good" : "info",
      text: `${p.kind === "exercise" ? "Home exercises" : "Diet plan"} "${p.title}"${
        mine ? "" : " (another doctor's plan)"
      }: ${bits.join("; ")}`,
      ...(mine ? { href: hrefFor(p.kind, "doctor") } : {}),
    });
  }
  return out;
}

/* ------------------------------------------------------------ clinic view */

export type ClinicHomePlanRow = {
  id: string;
  kind: HomePlanKind;
  title: string;
  patient: string;
  doctor: string;
  startsLabel: string;
  endsLabel: string;
  dayNumber: number;
  totalDays: number;
  logged: number;
  adherence: number | null;
  lastLogLabel: string | null;
  quiet: boolean;
  status: "active" | "finished" | "done" | "stopped" | "upcoming";
};

/** Every home plan set by the clinic's doctors: who follows them and who has gone quiet. */
export async function clinicHomePlans(
  db: PrismaClient,
  clinicId: string,
  now = new Date(),
  take = 200,
) {
  const today = exIstDay(now);
  const assoc = await db.clinicDoctorAssociation.findMany({
    where: { clinicId, status: "ACTIVE" },
    select: {
      doctorProfileId: true,
      doctor: {
        select: { displayName: true, user: { select: { name: true } } },
      },
    },
  });
  const docName = new Map(
    assoc.map((a) => [
      a.doctorProfileId,
      a.doctor.displayName?.trim() || a.doctor.user.name || "Doctor",
    ]),
  );
  const plans = docName.size
    ? await loadPlans(db, {
        doctorProfileId: { in: [...docName.keys()] },
        updatedSince: new Date(now.getTime() - 60 * 86_400_000),
      })
    : [];
  const users = await db.user.findMany({
    where: { id: { in: [...new Set(plans.map((p) => p.patientUserId))] } },
    select: { id: true, name: true },
  });
  const userName = new Map(users.map((u) => [u.id, u.name ?? "Patient"]));
  const members = await memberNames(
    db,
    plans.map((p) => p.familyMemberId),
  );
  const rows: ClinicHomePlanRow[] = plans.map((p) => {
    const end = planEnd(p.startsOn, p.weeks);
    const running =
      p.status === "active" && today <= end && today >= p.startsOn;
    const stop = effectiveEnd(p);
    const last = today < stop ? today : stop;
    const elapsed = today < p.startsOn ? 0 : daysBetween(p.startsOn, last) + 1;
    const days = [...new Set(loggedOf(p))]
      .filter((d) => d >= p.startsOn && d <= last)
      .sort();
    const lastLog = days.at(-1) ?? null;
    const sinceLog = daysBetween(lastLog ?? exAddDays(p.startsOn, -1), today);
    return {
      id: p.id,
      kind: p.kind,
      title: p.title,
      patient: p.familyMemberId
        ? `${members.get(p.familyMemberId) ?? "Family member"} (${userName.get(p.patientUserId) ?? "Patient"})`
        : (userName.get(p.patientUserId) ?? "Patient"),
      doctor: docName.get(p.doctorProfileId) ?? "Doctor",
      startsLabel: dayLabel(p.startsOn),
      endsLabel: dayLabel(end),
      dayNumber: elapsed,
      totalDays: p.weeks * 7,
      logged: days.length,
      adherence: pct(days.length, elapsed),
      lastLogLabel: lastLog ? dayLabel(lastLog) : null,
      quiet: running && elapsed >= 3 && sinceLog > 3,
      status: running
        ? "active"
        : p.status === "active"
          ? today < p.startsOn
            ? "upcoming"
            : "finished"
          : (p.status as "done" | "stopped"),
    };
  });
  const order = (r: ClinicHomePlanRow) =>
    r.quiet ? 0 : r.status === "active" ? 1 : r.status === "upcoming" ? 2 : 3;
  rows.sort(
    (a, b) => order(a) - order(b) || (a.adherence ?? 0) - (b.adherence ?? 0),
  );
  const running = rows.filter((r) => r.status === "active");
  const avg = (xs: number[]) =>
    xs.length ? Math.round(xs.reduce((s, n) => s + n, 0) / xs.length) : null;
  const byDoctor = [...docName.entries()]
    .map(([id, name]) => {
      const mine = plans
        .map((p, i) => ({ p, r: rows.find((x) => x.id === p.id)!, i }))
        .filter((x) => x.p.doctorProfileId === id);
      const live = mine.filter((x) => x.r.status === "active");
      return {
        doctorProfileId: id,
        name,
        plans: mine.length,
        running: live.length,
        exercise: mine.filter((x) => x.p.kind === "exercise").length,
        diet: mine.filter((x) => x.p.kind === "diet").length,
        quiet: live.filter((x) => x.r.quiet).length,
        adherence: avg(
          live.map((x) => x.r.adherence).filter((n): n is number => n != null),
        ),
      };
    })
    .filter((d) => d.plans > 0)
    .sort((a, b) => b.running - a.running || a.name.localeCompare(b.name));
  return {
    today,
    todayLabel: dayLabel(today),
    totals: {
      running: running.length,
      exercise: running.filter((r) => r.kind === "exercise").length,
      diet: running.filter((r) => r.kind === "diet").length,
      quiet: running.filter((r) => r.quiet).length,
      onTrack: running.filter((r) => (r.adherence ?? 0) >= 70).length,
      adherence: avg(
        running.map((r) => r.adherence).filter((n): n is number => n != null),
      ),
      finished: rows.filter(
        (r) => r.status === "finished" || r.status === "done",
      ).length,
    },
    byDoctor,
    plans: rows.slice(0, take),
  };
}

export type ClinicHomePlansView = Awaited<ReturnType<typeof clinicHomePlans>>;

/* ------------------------------------------------------------ care points */

/** Care point rows a patient has earned from home plans: good weeks and finished plans. */
export async function homePlanEarnings(
  db: PrismaClient,
  userId: string,
  since: Date,
  now = new Date(),
): Promise<{ reason: "homeplan" | "planDone"; refId: string; at: Date }[]> {
  const today = exIstDay(now);
  const plans = await loadPlans(db, { patientUserId: userId });
  const out: { reason: "homeplan" | "planDone"; refId: string; at: Date }[] =
    [];
  const at = (day: string) => new Date(`${day}T14:30:00Z`);
  for (const p of plans) {
    const days = loggedOf(p);
    for (const w of goodWeeks(p, days, today)) {
      const when = at(w.day);
      if (when >= since && when <= now)
        out.push({
          reason: "homeplan",
          refId: `${p.id}:w${w.index}`,
          at: when,
        });
    }
    if (earnsCertificate(p, days, today)) {
      const when = at(certificateEnd(p));
      const t = when > now ? now : when;
      if (t >= since) out.push({ reason: "planDone", refId: p.id, at: t });
    }
  }
  return out;
}

/* ------------------------------------------------------------ nudges */

/** IST minute of the day. */
const istMinute = (d: Date) => {
  const t = new Date(d.getTime() + 330 * 60_000);
  return t.getUTCHours() * 60 + t.getUTCMinutes();
};

/**
 * Pure: days missed in a row before today (from the last logged day, or the
 * start of the plan when nothing is logged).
 */
export function missedRun(
  startsOn: string,
  loggedDays: string[],
  today: string,
) {
  const before = loggedDays.filter((d) => d < today && d >= startsOn).sort();
  const from = before.length ? exAddDays(before.at(-1)!, 1) : startsOn;
  return from >= today ? 0 : daysBetween(from, today);
}

/**
 * Sweep step, after 6 pm India time: a gentle note when a running plan has
 * gone two days without a log and nothing is logged today yet (once per
 * lapse), and a "well done" when a finished plan earns its certificate.
 */
export async function sendHomePlanNudges(db: PrismaClient, now = new Date()) {
  if (istMinute(now) < 18 * 60) return { homePlanNudges: 0, homePlanCerts: 0 };
  const today = exIstDay(now);
  const plans = await loadPlans(
    db,
    { updatedSince: new Date(now.getTime() - 14 * 86_400_000) },
    exAddDays(today, -14),
  );
  let nudges = 0;
  let certs = 0;
  for (const p of plans) {
    const end = planEnd(p.startsOn, p.weeks);
    const days = loggedOf(p);
    const what = p.kind === "exercise" ? "exercise plan" : "diet plan";
    if (p.status === "active" && today >= p.startsOn && today <= end) {
      if (days.includes(today) || missedRun(p.startsOn, days, today) !== 2)
        continue;
      const key = `hp:${p.id}:${today}`;
      const r = await db.patientMoment.createMany({
        data: [{ userId: p.patientUserId, key, notifiedAt: now }],
        skipDuplicates: true,
      });
      if (!r.count) continue;
      await notifyUser(db, {
        userId: p.patientUserId,
        kind: "reminder",
        title: `Your ${what} misses you`,
        body: `"${p.title}" has had a quiet two days. A little today is a good start.`,
        href: `${hrefFor(p.kind, "patient")}#${p.id}`,
      }).catch(() => null);
      nudges++;
    } else if (
      daysBetween(certificateEnd(p), today) <= 7 &&
      earnsCertificate(p, days, today)
    ) {
      const r = await db.patientMoment.createMany({
        data: [
          { userId: p.patientUserId, key: `hpc:${p.id}`, notifiedAt: now },
        ],
        skipDuplicates: true,
      });
      if (!r.count) continue;
      await notifyUser(db, {
        userId: p.patientUserId,
        kind: "summary",
        title: "Well done: you finished your plan",
        body: `You kept up "${p.title}". Your certificate is ready to view and print.`,
        href: `/patient/plan-certificate/${p.id}`,
      }).catch(() => null);
      certs++;
    }
  }
  return { homePlanNudges: nudges, homePlanCerts: certs };
}

/* ------------------------------------------------------------ certificate */

export type PlanCertificate = {
  id: string;
  kind: HomePlanKind;
  kindLabel: string;
  title: string;
  patientName: string;
  doctorName: string;
  startsLabel: string;
  endsLabel: string;
  days: number;
  logged: number;
  highlights: string[];
  issuedLabel: string;
};

/** The patient's certificate for a finished home plan (404 until it is earned). */
export async function planCertificate(
  db: PrismaClient,
  userId: string,
  planId: string,
  now = new Date(),
): Promise<PlanCertificate> {
  const today = exIstDay(now);
  const plans = await loadPlans(db, { patientUserId: userId });
  const p = plans.find((x) => x.id === planId);
  const days = p ? loggedOf(p) : [];
  if (!p || !earnsCertificate(p, days, today))
    throw new AuthorizationError(
      "NOT_FOUND",
      "This certificate isn't ready yet.",
      404,
    );
  const end = certificateEnd(p);
  const logged = new Set(days.filter((d) => d >= p.startsOn && d <= end)).size;
  const [user, member, doc] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    p.familyMemberId
      ? db.patientFamilyMember.findUnique({
          where: { id: p.familyMemberId },
          select: { fullName: true, relationship: true },
        })
      : null,
    db.doctorProfile.findUnique({
      where: { id: p.doctorProfileId },
      select: { displayName: true, user: { select: { name: true } } },
    }),
  ]);
  const logs = p.logs
    .filter((l) => l.day >= p.startsOn && l.day <= end)
    .sort((a, b) => a.day.localeCompare(b.day));
  const highlights: string[] = [];
  const weeks = goodWeeks(p, days, end).length;
  if (weeks) highlights.push(`${weeks} good week${weeks === 1 ? "" : "s"}`);
  if (p.kind === "exercise") {
    const pains = logs.filter((l) => l.pain != null).map((l) => l.pain!);
    if (pains.length > 1 && pains.at(-1)! < pains[0]!)
      highlights.push(
        `Pain eased from ${pains[0]} to ${pains.at(-1)} out of 10`,
      );
  } else {
    const kg = logs.filter((l) => l.weightKg != null).map((l) => l.weightKg!);
    if (kg.length > 1 && kg.at(-1)! < kg[0]!)
      highlights.push(
        `Weight ${kg[0]} → ${kg.at(-1)} kg (${Math.round((kg[0]! - kg.at(-1)!) * 10) / 10} kg less)`,
      );
    const kept = logs.filter((l) => l.avoided === true).length;
    if (kept) highlights.push(`Kept off foods to avoid on ${kept} days`);
  }
  return {
    id: p.id,
    kind: p.kind,
    kindLabel: p.kind === "exercise" ? "Home exercise plan" : "Diet plan",
    title: p.title,
    patientName:
      (member && member.relationship !== "SELF" ? member.fullName : null) ??
      user?.name ??
      "Patient",
    doctorName: doc?.displayName?.trim() || doc?.user.name || "Your doctor",
    startsLabel: dayLabel(p.startsOn),
    endsLabel: dayLabel(end),
    days: daysBetween(p.startsOn, end) + 1,
    logged,
    highlights,
    issuedLabel: dayLabel(end < today ? exAddDays(end, 1) : today),
  };
}

/** Ids of the patient's plans that have a certificate ready (for links on the boards). */
export async function certificatePlanIds(
  db: PrismaClient,
  userId: string,
  now = new Date(),
): Promise<Set<string>> {
  const today = exIstDay(now);
  const plans = await loadPlans(db, {
    patientUserId: userId,
    updatedSince: new Date(now.getTime() - 120 * 86_400_000),
  });
  return new Set(
    plans
      .filter((p) => earnsCertificate(p, loggedOf(p), today))
      .map((p) => p.id),
  );
}
