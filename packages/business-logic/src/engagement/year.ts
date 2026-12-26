import type { Prisma, PrismaClient } from "@docbook/database";
import { notifyUser } from "./inbox";
import { quitFactsFor, quitMoney } from "./quit-rewards";
import { breatheFactsFor } from "./breathe-rewards";
import { mindFactsFor } from "./mind-rewards";
import { sugarFactsFor } from "./sugar-rewards";
import { jointFactsFor } from "./joint-rewards";
import { listRecallCampaigns } from "./recall-campaigns";

/**
 * Year in review: a calm, factual recap for patients, doctors and clinics.
 * Counts only, nothing clinical, so the share card is safe to post.
 */

const IST_MS = 330 * 60_000;
const DAY = 86_400_000;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** The year a recap is about: last year during January, else this year. */
export function reviewYear(now = new Date()): number {
  const ist = new Date(now.getTime() + IST_MS);
  return ist.getUTCMonth() === 0
    ? ist.getUTCFullYear() - 1
    : ist.getUTCFullYear();
}

/** December and January: when the home page shows the recap card. */
export function isRecapSeason(now = new Date()): boolean {
  const m = new Date(now.getTime() + IST_MS).getUTCMonth();
  return m === 11 || m === 0;
}

/**
 * Bounds for @db.Date columns: those hold the IST calendar day at UTC midnight,
 * so comparing them with IST instants (yearRange) moves 31 December into the
 * next year.
 */
export function yearDayRange(year: number) {
  return {
    gte: new Date(Date.UTC(year, 0, 1)),
    lt: new Date(Date.UTC(year + 1, 0, 1)),
  };
}

export function yearRange(year: number) {
  return {
    start: new Date(Date.UTC(year, 0, 1) - IST_MS),
    end: new Date(Date.UTC(year + 1, 0, 1) - IST_MS),
  };
}

const istDate = (d: Date) => new Date(d.getTime() + IST_MS);
const istDay = (d: Date) => istDate(d).toISOString().slice(0, 10);

/** Pure: longest run of consecutive days in a list of YYYY-MM-DD. */
export function longestStreak(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev = 0;
  for (const d of sorted) {
    const t = Date.parse(`${d}T00:00:00Z`);
    run = run && t - prev === DAY ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

/** Pure: counts per IST month (12 values) and the busiest month name. */
export function monthly(dates: Date[]): {
  counts: number[];
  busiest: string | null;
} {
  const counts = Array.from({ length: 12 }, () => 0);
  for (const d of dates) counts[istDate(d).getUTCMonth()]! += 1;
  const max = Math.max(...counts);
  return { counts, busiest: max > 0 ? MONTHS[counts.indexOf(max)]! : null };
}

function busiestWeekday(dates: Date[]): string | null {
  if (!dates.length) return null;
  const c = Array.from({ length: 7 }, () => 0);
  for (const d of dates) c[istDate(d).getUTCDay()]! += 1;
  return WEEKDAYS[c.indexOf(Math.max(...c))]!;
}

const docName = (d: { displayName: string | null; user: { name: string } }) =>
  d.displayName?.trim() || d.user.name;

export type YearStat = {
  key: string;
  label: string;
  value: number | string;
  hint?: string;
};
export type NextStep = { title: string; body: string; href: string };

export type PatientYear = {
  year: number;
  hasData: boolean;
  stats: YearStat[];
  monthly: number[];
  busiestMonth: string | null;
  topSpeciality: string | null;
  doctors: string[];
  next: NextStep;
};

export async function patientYear(
  db: PrismaClient,
  userId: string,
  year: number,
  now = new Date(),
): Promise<PatientYear> {
  const { start, end } = yearRange(year);
  const range = { gte: start, lt: end };
  const [
    visits,
    readings,
    labs,
    vaccines,
    rx,
    programmes,
    points,
    nextFollowUp,
  ] = await Promise.all([
    db.appointment.findMany({
      where: { patientUserId: userId, status: "COMPLETED", startsAt: range },
      select: {
        startsAt: true,
        familyMemberId: true,
        doctorProfileId: true,
        doctor: {
          select: {
            displayName: true,
            user: { select: { name: true } },
            specialities: {
              select: { speciality: { select: { name: true } } },
              take: 1,
            },
          },
        },
      },
    }),
    db.vitalReading.findMany({
      where: { ownerUserId: userId, takenAt: range },
      select: { takenAt: true },
    }),
    db.labValue.count({
      where: { ownerUserId: userId, takenOn: yearDayRange(year) },
    }),
    db.vaccineDose.count({ where: { userId, givenOn: yearDayRange(year) } }),
    db.prescription.count({
      where: { patientUserId: userId, createdAt: range },
    }),
    db.healthProgram.count({
      where: {
        patientUserId: userId,
        startDate: { lt: yearDayRange(year).lt },
        OR: [{ endedAt: null }, { endedAt: { gte: start } }],
      },
    }),
    db.carePointEntry.aggregate({
      where: { userId, points: { gt: 0 }, createdAt: range },
      _sum: { points: true },
    }),
    db.followUp.findFirst({
      where: {
        patientUserId: userId,
        status: "OPEN",
        dueDate: { gte: new Date(now.getTime() - 30 * DAY) },
      },
      orderBy: { dueDate: "asc" },
      select: {
        dueDate: true,
        doctor: {
          select: {
            displayName: true,
            slug: true,
            user: { select: { name: true } },
          },
        },
      },
    }),
  ]);
  const doctors = new Map<string, string>();
  const specCount = new Map<string, number>();
  for (const v of visits) {
    doctors.set(v.doctorProfileId, docName(v.doctor));
    const s = v.doctor.specialities[0]?.speciality.name;
    if (s) specCount.set(s, (specCount.get(s) ?? 0) + 1);
  }
  const family = new Set(visits.map((v) => v.familyMemberId).filter(Boolean))
    .size;
  const readingDays = readings.map((r) => istDay(r.takenAt));
  const m = monthly(visits.map((v) => v.startsAt));
  const topSpeciality =
    [...specCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const stats: YearStat[] = [
    {
      key: "visits",
      label: "Visits",
      value: visits.length,
      hint: doctors.size
        ? `with ${doctors.size} doctor${doctors.size > 1 ? "s" : ""}`
        : undefined,
    },
    { key: "family", label: "Family members cared for", value: family },
    {
      key: "readings",
      label: "Readings logged",
      value: readings.length,
      hint: readings.length
        ? `best run ${longestStreak(readingDays)} day${longestStreak(readingDays) === 1 ? "" : "s"} in a row`
        : undefined,
    },
    { key: "labs", label: "Lab results saved", value: labs },
    { key: "vaccines", label: "Vaccines recorded", value: vaccines },
    { key: "rx", label: "Prescriptions", value: rx },
    { key: "programmes", label: "Health programmes", value: programmes },
    {
      key: "points",
      label: "Care points earned",
      value: points._sum.points ?? 0,
    },
  ];
  // Plan N3: tobacco-free days this year on a quit plan.
  const quit = await quitFactsFor(
    db,
    userId,
    `${year}-01-01`,
    `${year}-12-31`,
    istDay(now),
  );
  if (quit && quit.facts.free)
    stats.splice(stats.length - 1, 0, {
      key: "tobacco",
      label: "Tobacco-free days",
      value: quit.facts.free,
      hint: quit.facts.saved
        ? `${quitMoney(quit.facts.saved)} saved`
        : undefined,
    });
  // Plan O3: days breathing was noted this year on a breathing plan.
  const breathe = await breatheFactsFor(
    db,
    userId,
    `${year}-01-01`,
    `${year}-12-31`,
  );
  if (breathe && breathe.facts.logged)
    stats.splice(stats.length - 1, 0, {
      key: "breathing",
      label: "Breathing checks",
      value: breathe.facts.logged,
      hint: `${breathe.facts.green} green day${breathe.facts.green === 1 ? "" : "s"}`,
    });
  // Plan P3: days mood was noted this year on Calm mind.
  const mind = await mindFactsFor(db, userId, `${year}-01-01`, `${year}-12-31`);
  if (mind && mind.facts.logged)
    stats.splice(stats.length - 1, 0, {
      key: "mind",
      label: "Mood notes",
      value: mind.facts.logged,
      hint: `${mind.facts.checks} two-week check${mind.facts.checks === 1 ? "" : "s"}`,
    });
  // Plan Q3: sugar and BP readings this year on Steady sugar.
  const sugar = await sugarFactsFor(
    db,
    userId,
    `${year}-01-01`,
    `${year}-12-31`,
  );
  if (sugar && sugar.facts.readings) {
    const f = sugar.facts;
    const judged = f.sugar + f.bp;
    stats.splice(stats.length - 1, 0, {
      key: "sugar",
      label: "Sugar and BP readings",
      value: f.readings,
      hint: `${judged ? Math.round(((f.sugarIn + f.bpIn) / judged) * 100) : 0}% in range`,
    });
  }
  // Plan R3: days joint pain was noted this year on Easy joints.
  const joints = await jointFactsFor(
    db,
    userId,
    `${year}-01-01`,
    `${year}-12-31`,
  );
  if (joints && joints.facts.daysNoted)
    stats.splice(stats.length - 1, 0, {
      key: "joints",
      label: "Joint pain notes",
      value: joints.facts.daysNoted,
      hint: `${joints.facts.exerciseDays} exercise day${joints.facts.exerciseDays === 1 ? "" : "s"}`,
    });
  let next: NextStep;
  if (nextFollowUp) {
    const d = nextFollowUp.doctor;
    next = {
      title: `Follow-up with ${docName(d)}`,
      body: `Your doctor asked to see you again around ${istDay(nextFollowUp.dueDate).split("-").reverse().join("/")}.`,
      href: `/book/${d.slug}`,
    };
  } else if (programmes) {
    next = {
      title: "Keep logging your readings",
      body: "A few readings a week help your doctor adjust your care.",
      href: "/patient/programs",
    };
  } else {
    next = {
      title: `Start ${year + 1} with a health checkup`,
      body: "A yearly checkup catches problems early, when they are easiest to treat.",
      href: "/health-checkups",
    };
  }
  return {
    year,
    hasData:
      stats.some(
        (s) => typeof s.value === "number" && s.value > 0 && s.key !== "points",
      ) || readings.length > 0,
    stats,
    monthly: m.counts,
    busiestMonth: m.busiest,
    topSpeciality,
    doctors: [...doctors.values()].slice(0, 6),
    next,
  };
}

export type PracticeYear = {
  year: number;
  hasData: boolean;
  stats: YearStat[];
  monthly: number[];
  busiestMonth: string | null;
  busiestWeekday: string | null;
};

export async function doctorYear(
  db: PrismaClient,
  doctorProfileId: string,
  year: number,
): Promise<PracticeYear> {
  const { start, end } = yearRange(year);
  const range = { gte: start, lt: end };
  const [visits, reviews, sent, received, rx, programmes] = await Promise.all([
    db.appointment.findMany({
      where: { doctorProfileId, status: "COMPLETED", startsAt: range },
      select: { startsAt: true, patientUserId: true, familyMemberId: true },
    }),
    db.doctorReview.aggregate({
      where: { doctorProfileId, hidden: false, createdAt: range },
      _count: true,
      _avg: { rating: true },
    }),
    db.doctorReferral.count({
      where: { fromDoctorProfileId: doctorProfileId, createdAt: range },
    }),
    db.doctorReferral.count({
      where: { toDoctorProfileId: doctorProfileId, createdAt: range },
    }),
    db.prescription.count({ where: { doctorProfileId, createdAt: range } }),
    db.healthProgram.count({
      where: { doctorProfileId, startDate: yearDayRange(year) },
    }),
  ]);
  const key = (v: { patientUserId: string; familyMemberId: string | null }) =>
    `${v.patientUserId}:${v.familyMemberId ?? ""}`;
  const patients = new Set(visits.map(key));
  // New = first ever completed visit with this doctor falls in this year.
  const before = await db.appointment.findMany({
    where: { doctorProfileId, status: "COMPLETED", startsAt: { lt: start } },
    distinct: ["patientUserId", "familyMemberId"],
    select: { patientUserId: true, familyMemberId: true },
  });
  const seen = new Set(before.map(key));
  const fresh = [...patients].filter((p) => !seen.has(p)).length;
  const m = monthly(visits.map((v) => v.startsAt));
  const avg = reviews._avg.rating;
  return {
    year,
    hasData: visits.length > 0,
    stats: [
      { key: "visits", label: "Visits completed", value: visits.length },
      {
        key: "patients",
        label: "Patients helped",
        value: patients.size,
        hint: `${fresh} new · ${patients.size - fresh} returning`,
      },
      {
        key: "rating",
        label: "Average rating",
        value: avg != null ? avg.toFixed(1) : "–",
        hint: `${reviews._count} review${reviews._count === 1 ? "" : "s"}`,
      },
      { key: "rx", label: "Prescriptions written", value: rx },
      {
        key: "referrals",
        label: "Referrals",
        value: sent + received,
        hint: `${sent} sent · ${received} received`,
      },
      {
        key: "programmes",
        label: "Health programmes started",
        value: programmes,
      },
    ],
    monthly: m.counts,
    busiestMonth: m.busiest,
    busiestWeekday: busiestWeekday(visits.map((v) => v.startsAt)),
  };
}

export async function clinicYear(
  db: PrismaClient,
  clinicId: string,
  year: number,
): Promise<PracticeYear> {
  const { start, end } = yearRange(year);
  const range = { gte: start, lt: end };
  const scope: Prisma.AppointmentWhereInput = {
    OR: [{ clinicBranch: { clinicId } }, { association: { clinicId } }],
  };
  const [visits, noShows, nudged, kept, feedback, received, campaigns] =
    await Promise.all([
      db.appointment.findMany({
        where: { ...scope, status: "COMPLETED", startsAt: range },
        select: {
          startsAt: true,
          patientUserId: true,
          familyMemberId: true,
          doctorProfileId: true,
        },
      }),
      db.appointment.count({
        where: { ...scope, status: "NO_SHOW", startsAt: range },
      }),
      db.appointment.count({ where: { ...scope, riskNudgedAt: range } }),
      db.appointment.count({
        where: { ...scope, riskNudgedAt: range, status: "COMPLETED" },
      }),
      db.visitFeedback.aggregate({
        where: { clinicId, createdAt: range },
        _avg: { score: true },
        _count: true,
      }),
      db.inventoryMovement.aggregate({
        where: { clinicId, reason: "received", createdAt: range },
        _sum: { delta: true },
        _count: true,
      }),
      listRecallCampaigns(db, { clinicId }).catch(() => []),
    ]);
  const inYear = campaigns.filter((c) => {
    const t = new Date(c.createdAt);
    return t >= start && t < end;
  });
  const patients = new Set(
    visits.map((v) => `${v.patientUserId}:${v.familyMemberId ?? ""}`),
  ).size;
  const doctors = new Set(visits.map((v) => v.doctorProfileId)).size;
  const rate =
    visits.length + noShows
      ? Math.round((noShows / (visits.length + noShows)) * 100)
      : 0;
  const m = monthly(visits.map((v) => v.startsAt));
  return {
    year,
    hasData: visits.length > 0 || noShows > 0,
    stats: [
      {
        key: "visits",
        label: "Visits completed",
        value: visits.length,
        hint: `${doctors} doctor${doctors === 1 ? "" : "s"}`,
      },
      { key: "patients", label: "Patients seen", value: patients },
      {
        key: "noshow",
        label: "No-show rate",
        value: `${rate}%`,
        hint: `${noShows} missed`,
      },
      {
        key: "kept",
        label: "Kept after a reminder",
        value: kept,
        hint: `${nudged} asked to confirm`,
      },
      {
        key: "recall",
        label: "Booked from recall",
        value: inYear.reduce((s, c) => s + c.booked, 0),
        hint: `${inYear.reduce((s, c) => s + c.sent, 0)} messaged`,
      },
      {
        key: "feedback",
        label: "Visit feedback",
        value:
          feedback._avg.score != null ? feedback._avg.score.toFixed(1) : "–",
        hint: `${feedback._count} response${feedback._count === 1 ? "" : "s"}`,
      },
      {
        key: "stock",
        label: "Stock received",
        value: received._sum.delta ?? 0,
        hint: `${received._count} deliveries`,
      },
    ],
    monthly: m.counts,
    busiestMonth: m.busiest,
    busiestWeekday: busiestWeekday(visits.map((v) => v.startsAt)),
  };
}

/** Sweep: from 26 December to 10 January, tell each patient, doctor and clinic owner once that their recap is ready. */
export async function sendYearInReview(db: PrismaClient, now = new Date()) {
  const ist = istDate(now);
  const m = ist.getUTCMonth();
  const d = ist.getUTCDate();
  if (!((m === 11 && d >= 26) || (m === 0 && d <= 10)))
    return { yearInReview: 0 };
  const year = m === 11 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
  const { start, end } = yearRange(year);
  const where = {
    status: "COMPLETED" as const,
    startsAt: { gte: start, lt: end },
  };
  // Grouped in the database, so every person is reached without loading every visit.
  const [patients, doctors, branches, assocs] = await Promise.all([
    db.appointment.groupBy({ by: ["patientUserId"], where }),
    db.appointment.groupBy({ by: ["doctorProfileId"], where }),
    db.appointment.groupBy({ by: ["clinicBranchId"], where }),
    db.appointment.groupBy({ by: ["associationId"], where }),
  ]);
  const branchIds = branches.flatMap((b) =>
    b.clinicBranchId ? [b.clinicBranchId] : [],
  );
  const assocIds = assocs.flatMap((a) =>
    a.associationId ? [a.associationId] : [],
  );
  const [doctorUsers, branchClinics, assocClinics] = await Promise.all([
    db.doctorProfile.findMany({
      where: { id: { in: doctors.map((d) => d.doctorProfileId) } },
      select: { userId: true },
    }),
    branchIds.length
      ? db.clinicBranch.findMany({
          where: { id: { in: branchIds } },
          select: { clinicId: true },
        })
      : [],
    assocIds.length
      ? db.clinicDoctorAssociation.findMany({
          where: { id: { in: assocIds } },
          select: { clinicId: true },
        })
      : [],
  ]);
  // Keyed by person and recap: someone who is both a patient and a doctor gets both.
  const targets = new Map<
    string,
    { userId: string; href: string; title: string; body: string }
  >();
  const put = (
    userId: string,
    t: { href: string; title: string; body: string },
  ) => targets.set(`${userId} ${t.href}`, { userId, ...t });
  const clinicIds = new Set(
    [...branchClinics, ...assocClinics].map((c) => c.clinicId),
  );
  for (const v of patients) {
    put(v.patientUserId, {
      href: `/patient/year?y=${year}`,
      title: `Your ${year} in health`,
      body: "Your visits, readings and care points this year, and one thing to plan for next year.",
    });
  }
  for (const v of doctorUsers) {
    put(v.userId, {
      href: `/doctor/year?y=${year}`,
      title: `Your ${year} in practice`,
      body: "Patients helped, ratings, referrals and your busiest month.",
    });
  }
  if (clinicIds.size) {
    const owners = await db.clinicMembership.findMany({
      where: { clinicId: { in: [...clinicIds] }, role: "OWNER" },
      select: { userId: true },
    });
    for (const o of owners) {
      put(o.userId, {
        href: `/clinic/year?y=${year}`,
        title: `Your clinic's ${year}`,
        body: "Visits, no-shows avoided, recall bookings and more.",
      });
    }
  }
  // Recaps sent before claims were used have no claim yet: add one for each,
  // so nobody gets the same recap twice.
  const hrefs = [...new Set([...targets.values()].map((t) => t.href))];
  if (hrefs.length) {
    const already = await db.inAppNotification.findMany({
      where: { href: { in: hrefs }, createdAt: { gte: new Date(now.getTime() - 30 * 864e5) } },
      select: { userId: true, href: true },
    });
    if (already.length)
      await db.patientMoment.createMany({
        data: already.map((n) => ({
          userId: n.userId,
          key: `yir:${year}:${n.href}`,
          notifiedAt: now,
        })),
        skipDuplicates: true,
      });
  }
  let sent = 0;
  for (const { userId, ...t } of targets.values()) {
    if (sent >= 500) break;
    // Claimed first, so the same recap is never sent twice.
    const claimed = await db.patientMoment.createMany({
      data: [{ userId, key: `yir:${year}:${t.href}`, notifiedAt: now }],
      skipDuplicates: true,
    });
    if (!claimed.count) continue;
    await notifyUser(
      db,
      {
        userId,
        kind: "appointment",
        title: t.title,
        body: t.body,
        href: t.href,
      },
      { now, push: false },
    );
    sent += 1;
  }
  return { yearInReview: sent };
}
