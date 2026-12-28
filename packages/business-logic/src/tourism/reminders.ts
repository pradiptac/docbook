import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { istDateString, istMinuteOfDay } from "../engagement/dates";
import {
  requireTourismAccess,
  TOURISM_CLINIC_STAFF,
  type TourismAccessRole,
} from "./access";
import { getTourismConfig } from "./config";
import { isTourismCaseOpen, TOURISM_TERMINAL_STATUSES } from "./lifecycle";
import {
  remindTourismAnswer,
  sendTourismNotice,
  TOURISM_REQUEST_NOTICE_MAX,
  type TourismNoticeKind,
} from "./notices";
import {
  ACTIVE_PARTNER_WHERE,
  partnerRequestWhere,
  visiblePartnerRequestWhere,
} from "./partner-rules";
import {
  ACTIVE_PROVIDER_WHERE,
  providerRequestWhere,
  visibleRequestWhere,
} from "./request-rules";

/* The medical tourism step of the engagement sweep.
 *
 * Every notice has a key, made of the thing it is about, in patient_moment.
 * Its unique index (userId, key) decides who sends: the insert that adds the
 * row does, a retry or a second worker adds nothing and stays quiet. The row
 * comes before the notice, so a crash in between loses one notice and never
 * repeats one. Whether the person may still see the case is asked right before.
 *
 * Bookings have one row per link that holds the last known state in its key. */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Notices per run. What is left has no row yet, so the next run sends it. */
export const TOURISM_SWEEP_MAX = 300;
const PAGE = 200;
/** Reminders go out in the day, India time. */
const FROM_HOUR = 8;
const TO_HOUR = 21;

/** A request waits this long before the patient is reminded, once per wait. */
const PATIENT_WAIT = DAY;
/** The same for a provider or partner, and for telling the coordinator. */
const ANSWER_WAIT = 2 * DAY;
const LATE_WAIT = 4 * DAY;
/** Nothing older than this is worth a reminder. */
const STALE = 14 * DAY;
/** Plan changes are told together, once the last one is this old... */
const PLAN_QUIET = 10 * 60_000;
/** ...or the first one is this old, and once in each such window. */
const PLAN_LATEST = HOUR;
const PLAN_WINDOW = 3 * HOUR;
/** A change that could not be told in this time is not told. */
const PLAN_KEEP = DAY;
const TRIP_SOON_DAYS = 3;
const AFTER_FROM_DAYS = 2;
const AFTER_TO_DAYS = 10;

const PREFIX = "trip:";
const BOOKING = `${PREFIX}bk:`;

/** For erasure: the rows name a person's cases, requests and booking times. */
export const TOURISM_MOMENTS = {
  key: { startsWith: PREFIX },
} satisfies Prisma.PatientMomentWhereInput;

const REQUEST_SELECT = { id: true, status: true, updatedAt: true } as const;
const WAITING: ("AWAITING_APPROVAL" | "SENT" | "QUESTION")[] = [
  "AWAITING_APPROVAL",
  "SENT",
  "QUESTION",
];
const REQUESTS = {
  where: { status: { in: WAITING } },
  select: { ...REQUEST_SELECT, visibleUntil: true as const },
};

const caseSelect = (now: Date) =>
  ({
    id: true,
    reference: true,
    status: true,
    patientUserId: true,
    coordinatorUserId: true,
    travelFrom: true,
    travelTo: true,
    nextActionDue: true,
    members: {
      where: { state: "ACCEPTED" },
      select: { userId: true, acceptedAt: true },
    },
    requests: REQUESTS,
    partnerAsks: REQUESTS,
    itinerary: {
      where: {
        status: { in: ["PLANNED", "CONFIRMED"] },
        startsAt: { gt: now, lte: new Date(now.getTime() + DAY) },
      },
      select: { startsAt: true },
    },
    events: {
      where: {
        type: {
          in: ["itinerary_added", "itinerary_changed", "itinerary_removed"],
        },
        createdAt: { gt: new Date(now.getTime() - PLAN_KEEP) },
      },
      select: { id: true, actorUserId: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 200,
    },
    bookings: {
      select: {
        id: true,
        appointment: {
          select: { patientUserId: true, status: true, startsAt: true },
        },
        labBooking: {
          select: { patientUserId: true, status: true, slotStart: true },
        },
      },
    },
  }) satisfies Prisma.TourismCaseSelect;

type SweepCase = Prisma.TourismCaseGetPayload<{
  select: ReturnType<typeof caseSelect>;
}>;

type Reminder = {
  userId: string;
  kind: TourismNoticeKind;
  /** Sent if at least one of these is new. */
  keys: string[];
  /** At most one notice for this key, whatever it is about. */
  once?: string;
};

/** Steps of one visit count as one state: only news for the coordinator matters. */
const SAME_STATE: Record<string, string> = {
  CHECKED_IN: "CONFIRMED",
  IN_CONSULTATION: "CONFIRMED",
  PROCESSING: "SAMPLE_COLLECTED",
};
const BOOKING_OVER = ["CANCELLED", "EXPIRED", "NO_SHOW", "COMPLETED"];

function bookingsOf(c: SweepCase) {
  return c.bookings.flatMap(({ id, appointment: a, labBooking: b }) => {
    const [status, at] =
      a?.patientUserId === c.patientUserId
        ? [a.status, a.startsAt]
        : b?.patientUserId === c.patientUserId
          ? [b.status, b.slotStart]
          : [null, null];
    return status ? [{ id, status, at }] : [];
  });
}

/** What is due on a case now. Pure: sent before or not is decided later. */
function dueOn(c: SweepCase, now: Date): Reminder[] {
  const out: Reminder[] = [];
  const time = now.getTime();
  const olderThan = (at: Date, ms: number) =>
    time - at.getTime() >= ms && time - at.getTime() < STALE;
  const today = istDateString(now);
  const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? "";
  const helpers = c.members.map((m) => m.userId);
  const everyone = [c.patientUserId, ...helpers];

  const visible = [...c.requests, ...c.partnerAsks].filter(
    (r) => r.visibleUntil === null || r.visibleUntil > now,
  );
  const waits = (name: string, statuses: string[], ms: number) =>
    visible
      .filter((r) => statuses.includes(r.status) && olderThan(r.updatedAt, ms))
      .map((r) => `${PREFIX}${name}:${r.id}:${r.updatedAt.getTime()}`);

  out.push({
    userId: c.patientUserId,
    kind: "waiting",
    keys: waits("wait", ["AWAITING_APPROVAL", "QUESTION"], PATIENT_WAIT),
  });

  const staff = c.coordinatorUserId;
  if (staff) {
    out.push({
      userId: staff,
      kind: "lateForStaff",
      keys: waits("late", ["SENT"], LATE_WAIT),
    });
    const due = day(c.nextActionDue);
    if (due && due <= today && due > istDateString(now, -14)) {
      out.push({
        userId: staff,
        kind: "nextStepForStaff",
        keys: [`${PREFIX}next:${c.id}:${due}`],
      });
    }
  }

  // Changes to the plan, never to the person who made them.
  const joined = new Map(c.members.map((m) => [m.userId, m.acceptedAt]));
  for (const userId of new Set([...everyone, ...(staff ? [staff] : [])])) {
    const since = joined.get(userId)?.getTime() ?? 0;
    const news = c.events.filter(
      (e) => e.actorUserId !== userId && e.createdAt.getTime() > since,
    );
    if (!news.length) continue;
    const settled =
      time - c.events[0]!.createdAt.getTime() >= PLAN_QUIET ||
      time - news.at(-1)!.createdAt.getTime() >= PLAN_LATEST;
    if (!settled) continue;
    out.push({
      userId,
      kind: userId === staff ? "planForStaff" : "plan",
      keys: [`${PREFIX}plan:${c.id}:${news[0]!.id}`],
      once: `${PREFIX}planned:${c.id}:${Math.floor(time / PLAN_WINDOW)}`,
    });
  }

  // From here on only what is certain to happen.
  if (c.status === "CONFIRMED" || c.status === "IN_PROGRESS") {
    const [from, to] = [day(c.travelFrom), day(c.travelTo)];
    if (from >= today && from <= istDateString(now, TRIP_SOON_DAYS)) {
      const keys = [`${PREFIX}soon:${c.id}:${from}`];
      out.push(
        ...everyone.map((userId) => ({
          userId,
          kind: "tripSoon" as const,
          keys,
        })),
      );
    }
    if (
      to &&
      to <= istDateString(now, -AFTER_FROM_DAYS) &&
      to >= istDateString(now, -AFTER_TO_DAYS)
    ) {
      out.push({
        userId: c.patientUserId,
        kind: "afterTrip",
        keys: [`${PREFIX}after:${c.id}`],
      });
    }
  }

  // One notice for a day of the plan. The patient already gets the normal
  // reminder of a booking, so a booking alone is only told to helpers.
  const dayKeys = (dates: Date[]) => [
    ...new Set(dates.map((d) => `${PREFIX}day:${c.id}:${istDateString(d)}`)),
  ];
  const items = c.itinerary.map((i) => i.startsAt);
  const visits = bookingsOf(c)
    .filter(
      (b) =>
        !BOOKING_OVER.includes(b.status) &&
        b.at > now &&
        b.at.getTime() <= time + DAY,
    )
    .map((b) => b.at);
  out.push(
    { userId: c.patientUserId, kind: "planSoon", keys: dayKeys(items) },
    ...helpers.map((userId) => ({
      userId,
      kind: "planSoon" as const,
      keys: dayKeys([...items, ...visits]),
    })),
  );
  return out.filter((r) => r.keys.length > 0);
}

/** True for the one caller that added a row. */
async function claim(
  db: PrismaClient,
  userId: string,
  keys: string[],
  now: Date,
): Promise<boolean> {
  const { count } = await db.patientMoment.createMany({
    data: keys.map((key) => ({ userId, key, notifiedAt: now })),
    skipDuplicates: true,
  });
  return count > 0;
}

/** The rows that are there, as "userId key", so that most work ends here. */
async function claimed(
  db: PrismaClient,
  wanted: { userId: string; keys: string[] }[],
): Promise<(userId: string, key: string) => boolean> {
  const rows = wanted.length
    ? await db.patientMoment.findMany({
        where: {
          userId: { in: [...new Set(wanted.map((w) => w.userId))] },
          key: { in: [...new Set(wanted.flatMap((w) => w.keys))] },
        },
        select: { userId: true, key: true },
      })
    : [];
  const known = new Set(rows.map((r) => `${r.userId} ${r.key}`));
  return (userId, key) => known.has(`${userId} ${key}`);
}

/**
 * Read now, right before a notice: the case still runs, and this person still
 * has the place on it that the notice is for. A removed helper, a lost role, a
 * new coordinator and an erased patient all end here.
 */
async function mayTell(
  db: PrismaClient,
  userId: string,
  caseId: string,
  kind: TourismNoticeKind,
): Promise<boolean> {
  try {
    const { row, access } = await requireTourismAccess(db, userId, caseId);
    if (row.status === "PAUSED" || !isTourismCaseOpen(row.status)) return false;
    if (kind.endsWith("ForStaff")) {
      return access.actor === "staff" && row.coordinatorUserId === userId;
    }
    const roles: TourismAccessRole[] = ["PATIENT", "MEMBER"];
    return roles.includes(access.role);
  } catch (error) {
    if (error instanceof AuthorizationError) return false;
    throw error;
  }
}

type Run = { now: Date; left: number; sent: number; failed: number };

/** One case or person that fails is counted and does not stop the others. */
async function isolated(run: Run, work: () => Promise<void>): Promise<void> {
  if (run.left <= 0) return;
  try {
    await work();
  } catch {
    run.failed += 1;
  }
}

function counted(run: Run) {
  run.left -= 1;
  run.sent += 1;
}

/** Rows by id, page after page, so that none is behind the first page forever. */
async function* pages<T extends { id: string }>(
  find: (page: {
    take: number;
    orderBy: { id: "asc" };
    cursor?: { id: string };
    skip?: number;
  }) => Promise<T[]>,
) {
  let last: string | null = null;
  for (;;) {
    const rows: T[] = await find({
      take: PAGE,
      orderBy: { id: "asc" },
      ...(last ? { cursor: { id: last }, skip: 1 } : {}),
    });
    if (rows.length) yield rows;
    if (rows.length < PAGE) return;
    last = rows.at(-1)!.id;
  }
}

/**
 * Tells the coordinator that a linked booking has another status or time.
 * Booking code does not know of this: the state is compared here. At night the
 * first state is still noted, and a change waits for the morning.
 */
async function sweepBookings(
  db: PrismaClient,
  run: Run,
  cases: SweepCase[],
  daytime: boolean,
) {
  const linked = cases.filter((c) => c.bookings.length > 0);
  if (!linked.length) return;
  const rows = await db.patientMoment.findMany({
    where: {
      userId: { in: linked.map((c) => c.patientUserId) },
      key: { startsWith: BOOKING },
    },
    select: { userId: true, key: true },
  });
  const known = new Map(
    rows.map((r) => [`${r.userId} ${r.key.split(":")[2]}`, r.key]),
  );
  for (const c of linked) {
    await isolated(run, async () => {
      const userId = c.patientUserId;
      let changed = false;
      for (const b of bookingsOf(c)) {
        const state = SAME_STATE[b.status] ?? b.status;
        const key = `${BOOKING}${b.id}:${state}:${b.at.getTime()}`;
        const before = known.get(`${userId} ${b.id}`);
        if (!before) await claim(db, userId, [key], run.now);
        else if (before !== key && daytime) {
          // Of two workers the second no longer finds the old key.
          const { count } = await db.patientMoment.updateMany({
            where: { userId, key: before },
            data: { key, notifiedAt: run.now },
          });
          changed ||= count > 0;
        }
      }
      const staff = c.coordinatorUserId;
      if (!changed || !staff) return;
      if (!(await mayTell(db, staff, c.id, "bookingForStaff"))) return;
      await sendTourismNotice(db, staff, "bookingForStaff", c, run.now);
      counted(run);
    });
  }
}

async function sweepCases(db: PrismaClient, run: Run, daytime: boolean) {
  const { now } = run;
  const open = pages((page) =>
    db.tourismCase.findMany({
      where: { status: { notIn: [...TOURISM_TERMINAL_STATUSES, "PAUSED"] } },
      select: caseSelect(now),
      ...page,
    }),
  );
  for await (const cases of open) {
    await sweepBookings(db, run, cases, daytime);
    if (!daytime) continue;
    const due = cases.flatMap((c) => dueOn(c, now).map((r) => ({ ...r, c })));
    const isClaimed = await claimed(db, due);
    for (const r of due) {
      const keys = r.keys.filter((key) => !isClaimed(r.userId, key));
      if (!keys.length) continue;
      await isolated(run, async () => {
        if (!(await mayTell(db, r.userId, r.c.id, r.kind))) return;
        if (r.once && !(await claim(db, r.userId, [r.once], now))) return;
        if (!(await claim(db, r.userId, keys, now))) return;
        await sendTourismNotice(db, r.userId, r.kind, r.c, now);
        counted(run);
      });
    }
    if (run.left <= 0) return;
  }
}

type Area = "doctor" | "clinic" | "partner";

/** Doctors, clinics, labs and partners with a request that waits for them. */
async function sweepAnswers(db: PrismaClient, run: Run) {
  const { now } = run;
  const waiting = {
    status: "SENT" as const,
    updatedAt: {
      lte: new Date(now.getTime() - ANSWER_WAIT),
      gt: new Date(now.getTime() - STALE),
    },
    case: { status: { not: "PAUSED" as const } },
  };
  // One notice a person and area, whatever number of requests wait.
  const people = new Map<
    string,
    { userId: string; area: Area; ids: string[]; keys: string[] }
  >();
  const add = (
    userId: string,
    area: Area,
    r: { id: string; updatedAt: Date },
  ) => {
    const p = people.get(`${area} ${userId}`) ?? {
      userId,
      area,
      ids: [],
      keys: [],
    };
    p.ids.push(r.id);
    p.keys.push(`${PREFIX}due:${r.id}:${r.updatedAt.getTime()}`);
    people.set(`${area} ${userId}`, p);
  };

  const asked = pages((page) =>
    db.tourismProviderRequest.findMany({
      where: {
        AND: [visibleRequestWhere(now), ACTIVE_PROVIDER_WHERE, waiting],
      },
      select: {
        ...REQUEST_SELECT,
        doctorProfile: { select: { userId: true } },
        clinic: {
          select: {
            memberships: {
              where: TOURISM_CLINIC_STAFF,
              select: { userId: true },
              orderBy: [{ role: "asc" }, { createdAt: "asc" }],
              take: TOURISM_REQUEST_NOTICE_MAX,
            },
          },
        },
      },
      ...page,
    }),
  );
  for await (const rows of asked) {
    for (const r of rows) {
      if (r.doctorProfile) add(r.doctorProfile.userId, "doctor", r);
      for (const m of r.clinic?.memberships ?? []) add(m.userId, "clinic", r);
    }
  }
  const askedPartners = pages((page) =>
    db.tourismPartnerRequest.findMany({
      where: {
        AND: [
          visiblePartnerRequestWhere(now),
          { partner: { is: ACTIVE_PARTNER_WHERE } },
          waiting,
        ],
      },
      select: { ...REQUEST_SELECT, partner: { select: { ownerUserId: true } } },
      ...page,
    }),
  );
  for await (const rows of askedPartners) {
    for (const r of rows) add(r.partner.ownerUserId, "partner", r);
  }

  const isClaimed = await claimed(db, [...people.values()]);
  for (const { userId, area, ids, keys: all } of people.values()) {
    const keys = all.filter((key) => !isClaimed(userId, key));
    if (!keys.length) continue;
    await isolated(run, async () => {
      const still = { id: { in: ids }, status: "SENT" as const };
      const found =
        area === "partner"
          ? await db.tourismPartnerRequest.findFirst({
              where: { AND: [partnerRequestWhere(userId, now), still] },
              select: { id: true },
            })
          : await db.tourismProviderRequest.findFirst({
              where: { AND: [providerRequestWhere(userId, now), still] },
              select: { id: true },
            });
      if (!found) return;
      const today = `${PREFIX}asked:${area}:${istDateString(now)}`;
      if (!(await claim(db, userId, [today], now))) return;
      if (!(await claim(db, userId, keys, now))) return;
      await remindTourismAnswer(db, userId, area, now);
      counted(run);
    });
  }
}

/** Registered in engagement/sweep.ts. Does nothing while the switch is off. */
export async function sendTourismNotes(
  db: PrismaClient,
  now = new Date(),
): Promise<{ tourismNotes: number; tourismNoteFailures: number }> {
  const run: Run = { now, left: TOURISM_SWEEP_MAX, sent: 0, failed: 0 };
  if ((await getTourismConfig(db)).enabled) {
    const minute = istMinuteOfDay(now);
    const daytime = minute >= FROM_HOUR * 60 && minute < TO_HOUR * 60;
    await sweepCases(db, run, daytime);
    if (daytime) await sweepAnswers(db, run);
  }
  return { tourismNotes: run.sent, tourismNoteFailures: run.failed };
}
