import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { istDateString, istDayRange } from "../engagement/dates";
import { isTourismOps, TOURISM_COORDINATOR_ROLES } from "./access";
import {
  TOURISM_CASE_STATUSES,
  TOURISM_TERMINAL_STATUSES,
  type TourismStatus,
} from "./lifecycle";

/*
 * The weekly look at medical tourism: counts, times and case references. No
 * names, no words a person typed, nothing about health. Read only.
 *
 * Every number comes from something the code records. What it does not record
 * is not estimated; the page says what is missing.
 */

export const TOURISM_REPORT_DAYS = [7, 30, 90, 365] as const;
/** Fewer than this says more about one trip than about the service. */
export const TOURISM_MIN_SAMPLE = 5;
/** A request without an answer after this many days counts as not answered. */
export const TOURISM_NO_ANSWER_DAYS = 4;
/** Nothing at all happened on the case for this long. */
export const TOURISM_QUIET_DAYS = 14;
const LIST_MAX = 500;

const DAY = 86_400_000;

/** `median` is null under TOURISM_MIN_SAMPLE; `n` of `of` have the time at all. */
export type TourismDuration = {
  medianHours: number | null;
  n: number;
  of: number;
};
/** `pct` is null while `of` is under TOURISM_MIN_SAMPLE. */
export type TourismRate = { count: number; of: number; pct: number | null };

export type TourismAskedReport = {
  sent: number;
  /** From the patient's yes to the first question, offer or no. */
  answerTime: TourismDuration;
  noAnswer: TourismRate;
  /** Sent back a price. */
  offered: TourismRate;
  chosen: number;
};

export type TourismAttentionReason =
  "no_coordinator" | "overdue" | "quiet" | "urgent";

export type TourismReport = {
  days: number;
  /** IST days, both included. */
  from: string;
  to: string;
  now: {
    open: number;
    byStatus: { status: TourismStatus; count: number }[];
    noCoordinator: number;
    overdue: number;
    medianAgeDays: number | null;
    oldestAgeDays: number | null;
  };
  cases: {
    created: number;
    closed: number;
    cancelledByPatient: number;
    /** By the team, or because the account was deleted. */
    cancelledByOthers: number;
    toTriage: TourismDuration;
    toCoordinator: TourismDuration;
  };
  providers: TourismAskedReport & { booked: TourismRate };
  bookings: { appointments: number; labs: number; cancelled: number };
  partners: TourismAskedReport & { done: number; cannot: number };
  fee: {
    agreedTrips: number;
    paidTrips: number;
    paidRate: TourismRate;
    collectedPaise: number;
    refundedPaise: number;
    refundedFees: number;
    /** Of trips finished in the period: what was paid less what went back. */
    keptPerClosedTripPaise: number | null;
  };
  sharing: { granted: number; ended: number; opened: number };
  attention: {
    total: number;
    rows: {
      id: string;
      reference: string;
      status: TourismStatus;
      reasons: TourismAttentionReason[];
      ageDays: number;
      quietDays: number;
      nextActionDue: string | null;
    }[];
  };
};

const OPEN = TOURISM_CASE_STATUSES.filter(
  (s) => !(TOURISM_TERMINAL_STATUSES as readonly string[]).includes(s),
);

const rate = (count: number, of: number): TourismRate => ({
  count,
  of,
  pct: of < TOURISM_MIN_SAMPLE ? null : Math.round((count / of) * 100),
});

const duration = (
  median: number | null,
  n: number,
  of: number,
): TourismDuration => ({
  medianHours:
    n < TOURISM_MIN_SAMPLE || median === null
      ? null
      : Math.round(median * 10) / 10,
  n,
  of,
});

/** Raw SQL gets ISO text cast to `timestamp`: the columns hold UTC without a zone. */
export async function getTourismReport(
  db: PrismaClient,
  viewerUserId: string,
  days: number,
  now = new Date(),
): Promise<TourismReport> {
  if (!(await isTourismOps(db, viewerUserId))) {
    throw new AuthorizationError("FORBIDDEN", "Super Admins only.", 403);
  }
  if (!(TOURISM_REPORT_DAYS as readonly number[]).includes(days)) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Choose 7, 30, 90 or 365 days.",
      400,
    );
  }
  const today = istDateString(now);
  const from = istDateString(now, 1 - days);
  const since = istDayRange(from).start;
  const [current, cases, times, providers, bookings, partners, fee, sharing] =
    await Promise.all([
      openCases(db, now, today),
      endedCases(db, since, now),
      startTimes(db, since, now),
      askedProviders(db, since, now),
      linkedBookings(db, since, now),
      askedPartners(db, since, now),
      fees(db, since, now),
      sharingCounts(db, since, now),
    ]);
  const { attention, ...open } = current;
  return {
    days,
    from,
    to: today,
    now: open,
    cases: { ...cases, ...times },
    providers,
    bookings,
    partners,
    fee,
    sharing,
    attention,
  };
}

async function openCases(db: PrismaClient, now: Date, today: string) {
  type Row = {
    id: string;
    reference: string;
    status: TourismStatus;
    urgent: boolean;
    due: string | null;
    created: number;
    last: number | null;
    staffed: boolean;
  };
  const rows = await db.$queryRaw<Row[]>`
    SELECT c."id", c."reference", c."status"::text AS "status", c."urgent",
           c."nextActionDue"::text AS "due",
           (extract(epoch FROM c."createdAt") * 1000)::float8 AS "created",
           (SELECT (extract(epoch FROM max(e."createdAt")) * 1000)::float8
              FROM "tourism_case_event" e WHERE e."caseId" = c."id") AS "last",
           EXISTS (SELECT 1 FROM "user_role" r
                    WHERE r."userId" = c."coordinatorUserId"
                      AND r."role"::text = ANY(${[...TOURISM_COORDINATOR_ROLES]})) AS "staffed"
      FROM "tourism_case" c
     WHERE c."status"::text = ANY(${[...OPEN]})
       AND c."createdAt" <= ${now.toISOString()}::timestamp
     ORDER BY c."createdAt", c."id"`;
  const daysSince = (ms: number) =>
    Math.max(0, Math.floor((now.getTime() - ms) / DAY));
  const seen = rows.map((r) => {
    const quietDays = daysSince(r.last ?? r.created);
    const paused = r.status === "PAUSED";
    const reasons: TourismAttentionReason[] = [];
    if (r.urgent) reasons.push("urgent");
    if (!r.staffed) reasons.push("no_coordinator");
    // A paused trip waits on purpose.
    if (!paused && r.due && r.due < today) reasons.push("overdue");
    if (!paused && quietDays >= TOURISM_QUIET_DAYS) reasons.push("quiet");
    return {
      id: r.id,
      reference: r.reference,
      status: r.status,
      reasons,
      ageDays: daysSince(r.created),
      quietDays,
      nextActionDue: r.due,
    };
  });
  // Urgent alone is a label, not something that is stuck.
  const stuck = seen
    .filter((r) => r.reasons.some((x) => x !== "urgent"))
    .sort(
      (a, b) =>
        Number(b.reasons.includes("urgent")) -
          Number(a.reasons.includes("urgent")) ||
        b.reasons.length - a.reasons.length ||
        b.ageDays - a.ageDays,
    );
  const ages = seen.map((r) => r.ageDays).sort((a, b) => a - b);
  const mid = Math.floor(ages.length / 2);
  return {
    open: seen.length,
    byStatus: OPEN.map((status) => ({
      status,
      count: seen.filter((r) => r.status === status).length,
    })),
    noCoordinator: seen.filter((r) => r.reasons.includes("no_coordinator"))
      .length,
    overdue: seen.filter((r) => r.reasons.includes("overdue")).length,
    medianAgeDays:
      ages.length < TOURISM_MIN_SAMPLE
        ? null
        : ages.length % 2
          ? ages[mid]!
          : Math.round((ages[mid - 1]! + ages[mid]!) / 2),
    oldestAgeDays: ages.at(-1) ?? null,
    attention: { total: stuck.length, rows: stuck.slice(0, LIST_MAX) },
  };
}

async function endedCases(db: PrismaClient, since: Date, now: Date) {
  const inPeriod = { gte: since, lte: now };
  const [created, closed, cancelled] = await Promise.all([
    db.tourismCase.count({ where: { createdAt: inPeriod } }),
    db.tourismCase.count({ where: { status: "CLOSED", closedAt: inPeriod } }),
    db.$queryRaw<{ total: number; patient: number }[]>`
      SELECT count(*)::int AS "total",
             (count(*) FILTER (WHERE EXISTS (
               SELECT 1 FROM "tourism_case_event" e
                WHERE e."caseId" = c."id" AND e."type" = 'status_changed'
                  AND e."data"->>'to' = 'CANCELLED'
                  AND e."actorUserId" = c."patientUserId")))::int AS "patient"
        FROM "tourism_case" c
       WHERE c."status" = 'CANCELLED'
         AND c."closedAt" BETWEEN ${since.toISOString()}::timestamp AND ${now.toISOString()}::timestamp`,
  ]);
  const { total, patient } = cancelled[0]!;
  return {
    created,
    closed,
    cancelledByPatient: patient,
    cancelledByOthers: total - patient,
  };
}

/** Of the cases sent in the period. One that still waits has no time yet, so `n` of `of`. */
async function startTimes(db: PrismaClient, since: Date, now: Date) {
  const [r] = await db.$queryRaw<
    {
      of: number;
      triage: number;
      triageMedian: number | null;
      staff: number;
      staffMedian: number | null;
    }[]
  >`
    WITH t AS (
      SELECT c."id",
             extract(epoch FROM min(e."createdAt") FILTER (
               WHERE e."type" = 'status_changed' AND e."data"->>'to' = 'TRIAGE') - c."createdAt") / 3600 AS "triage",
             extract(epoch FROM min(e."createdAt") FILTER (
               WHERE e."type" = 'coordinator_assigned'
                 AND e."data"->>'coordinatorUserId' IS NOT NULL) - c."createdAt") / 3600 AS "staff"
        FROM "tourism_case" c
        LEFT JOIN "tourism_case_event" e ON e."caseId" = c."id"
       WHERE c."createdAt" BETWEEN ${since.toISOString()}::timestamp AND ${now.toISOString()}::timestamp
       GROUP BY c."id")
    SELECT count(*)::int AS "of",
           count("triage")::int AS "triage",
           (percentile_cont(0.5) WITHIN GROUP (ORDER BY "triage"))::float8 AS "triageMedian",
           count("staff")::int AS "staff",
           (percentile_cont(0.5) WITHIN GROUP (ORDER BY "staff"))::float8 AS "staffMedian"
      FROM t`;
  return {
    toTriage: duration(r!.triageMedian, r!.triage, r!.of),
    toCoordinator: duration(r!.staffMedian, r!.staff, r!.of),
  };
}

type AskedRow = {
  sent: number;
  answered: number;
  median: number | null;
  /** Had the full TOURISM_NO_ANSWER_DAYS to answer. */
  judged: number;
  silent: number;
  offered: number;
  chosen: number;
};

function asked(r: AskedRow): TourismAskedReport {
  return {
    sent: r.sent,
    answerTime: duration(r.median, r.answered, r.sent),
    noAnswer: rate(r.silent, r.judged),
    offered: rate(r.offered, r.sent),
    chosen: r.chosen,
  };
}

/** Requests the patient let us send in the period. */
async function askedProviders(db: PrismaClient, since: Date, now: Date) {
  const wait = `${TOURISM_NO_ANSWER_DAYS} days`;
  const [r] = await db.$queryRaw<(AskedRow & { booked: number })[]>`
    WITH q AS (
      SELECT r."id", r."status"::text AS "status", r."approvedAt" AS "sentAt", r."decidedAt",
             min(e."createdAt") AS "answeredAt",
             coalesce(bool_or(e."type" = 'option_sent'), false) AS "offered",
             EXISTS (SELECT 1 FROM "tourism_booking_link" l WHERE l."requestId" = r."id") AS "booked"
        FROM "tourism_provider_request" r
        LEFT JOIN "tourism_case_event" e
          ON e."caseId" = r."caseId" AND e."data"->>'requestId' = r."id"
         AND e."type" IN ('request_asked', 'request_declined', 'option_sent')
       WHERE r."approvedAt" BETWEEN ${since.toISOString()}::timestamp AND ${now.toISOString()}::timestamp
       GROUP BY r."id"),
    j AS (
      SELECT *, "sentAt" + ${wait}::interval AS "until",
             -- Somebody else ended it before the time to answer was over.
             ("answeredAt" IS NULL AND "decidedAt" < "sentAt" + ${wait}::interval) AS "cut"
        FROM q)
    SELECT count(*)::int AS "sent",
           count("answeredAt")::int AS "answered",
           (percentile_cont(0.5) WITHIN GROUP (
             ORDER BY extract(epoch FROM "answeredAt" - "sentAt") / 3600))::float8 AS "median",
           (count(*) FILTER (WHERE "until" <= ${now.toISOString()}::timestamp AND "cut" IS NOT TRUE))::int AS "judged",
           (count(*) FILTER (WHERE "until" <= ${now.toISOString()}::timestamp AND "cut" IS NOT TRUE
              AND ("answeredAt" IS NULL OR "answeredAt" > "until")))::int AS "silent",
           (count(*) FILTER (WHERE "offered"))::int AS "offered",
           (count(*) FILTER (WHERE "status" = 'CHOSEN'))::int AS "chosen",
           (count(*) FILTER (WHERE "status" = 'CHOSEN' AND "booked"))::int AS "booked"
      FROM j`;
  return { ...asked(r!), booked: rate(r!.booked, r!.chosen) };
}

async function askedPartners(db: PrismaClient, since: Date, now: Date) {
  const wait = `${TOURISM_NO_ANSWER_DAYS} days`;
  const [r] = await db.$queryRaw<
    (AskedRow & { done: number; cannot: number })[]
  >`
    WITH q AS (
      SELECT r."id", r."status"::text AS "status", r."progress"::text AS "progress",
             r."approvedAt" AS "sentAt", r."decidedAt",
             min(e."createdAt") AS "answeredAt",
             coalesce(bool_or(e."type" = 'partner_quote_sent'), false) AS "offered"
        FROM "tourism_partner_request" r
        LEFT JOIN "tourism_case_event" e
          ON e."caseId" = r."caseId" AND e."data"->>'requestId' = r."id"
         AND e."type" IN ('partner_asked', 'partner_declined', 'partner_quote_sent')
       WHERE r."approvedAt" BETWEEN ${since.toISOString()}::timestamp AND ${now.toISOString()}::timestamp
       GROUP BY r."id"),
    j AS (
      SELECT *, "sentAt" + ${wait}::interval AS "until",
             ("answeredAt" IS NULL AND "decidedAt" < "sentAt" + ${wait}::interval) AS "cut"
        FROM q)
    SELECT count(*)::int AS "sent",
           count("answeredAt")::int AS "answered",
           (percentile_cont(0.5) WITHIN GROUP (
             ORDER BY extract(epoch FROM "answeredAt" - "sentAt") / 3600))::float8 AS "median",
           (count(*) FILTER (WHERE "until" <= ${now.toISOString()}::timestamp AND "cut" IS NOT TRUE))::int AS "judged",
           (count(*) FILTER (WHERE "until" <= ${now.toISOString()}::timestamp AND "cut" IS NOT TRUE
              AND ("answeredAt" IS NULL OR "answeredAt" > "until")))::int AS "silent",
           (count(*) FILTER (WHERE "offered"))::int AS "offered",
           (count(*) FILTER (WHERE "status" = 'CHOSEN'))::int AS "chosen",
           (count(*) FILTER (WHERE "progress" = 'DONE'))::int AS "done",
           (count(*) FILTER (WHERE "progress" = 'CANNOT'))::int AS "cannot"
      FROM j`;
  return { ...asked(r!), done: r!.done, cannot: r!.cannot };
}

async function linkedBookings(db: PrismaClient, since: Date, now: Date) {
  const createdAt = { gte: since, lte: now };
  const [appointments, labs, cancelled] = await Promise.all([
    db.tourismBookingLink.count({
      where: { createdAt, appointmentId: { not: null } },
    }),
    db.tourismBookingLink.count({
      where: { createdAt, labBookingId: { not: null } },
    }),
    db.tourismBookingLink.count({
      where: {
        createdAt,
        OR: [
          { appointment: { is: { status: "CANCELLED" } } },
          { labBooking: { is: { status: "CANCELLED" } } },
        ],
      },
    }),
  ]);
  return { appointments, labs, cancelled };
}

async function fees(db: PrismaClient, since: Date, now: Date) {
  const inPeriod = { gte: since, lte: now };
  const refunds = {
    payments: {
      select: {
        refunds: {
          where: { status: { not: "FAILED" as const } },
          select: { amountPaise: true },
        },
      },
    },
  };
  const back = (f: { payments: { refunds: { amountPaise: number }[] }[] }) =>
    f.payments
      .flatMap((p) => p.refunds)
      .reduce((sum, r) => sum + r.amountPaise, 0);
  const [agreed, paid, closed] = await Promise.all([
    db.tourismFee.findMany({
      where: { agreedAt: inPeriod, caseId: { not: null } },
      select: { caseId: true, paidAt: true },
    }),
    db.tourismFee.findMany({
      where: { paidAt: inPeriod },
      select: { totalPaise: true, ...refunds },
    }),
    db.tourismCase.findMany({
      where: { status: "CLOSED", closedAt: inPeriod },
      select: {
        fees: {
          where: { paidAt: { not: null } },
          select: { totalPaise: true, ...refunds },
        },
      },
    }),
  ]);
  const agreedTrips = new Set(agreed.map((f) => f.caseId)).size;
  const paidTrips = new Set(agreed.filter((f) => f.paidAt).map((f) => f.caseId))
    .size;
  const kept = closed
    .flatMap((c) => c.fees)
    .reduce((sum, f) => sum + f.totalPaise - back(f), 0);
  return {
    agreedTrips,
    paidTrips,
    paidRate: rate(paidTrips, agreedTrips),
    collectedPaise: paid.reduce((sum, f) => sum + f.totalPaise, 0),
    refundedPaise: paid.reduce((sum, f) => sum + back(f), 0),
    refundedFees: paid.filter((f) => back(f) > 0).length,
    keptPerClosedTripPaise:
      closed.length < TOURISM_MIN_SAMPLE
        ? null
        : Math.round(kept / closed.length),
  };
}

async function sharingCounts(db: PrismaClient, since: Date, now: Date) {
  const inPeriod = { gte: since, lte: now };
  const [granted, ended, opened] = await Promise.all([
    db.tourismConsentGrant.count({ where: { grantedAt: inPeriod } }),
    db.tourismConsentGrant.count({ where: { revokedAt: inPeriod } }),
    db.tourismCaseEvent.count({
      where: { type: "record_opened", createdAt: inPeriod },
    }),
  ]);
  return { granted, ended, opened };
}
