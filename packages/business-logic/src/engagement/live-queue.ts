import type {
  AppointmentModality,
  AppointmentStatus,
  PrismaClient,
} from "@docbook/database";
import { activeBreak } from "./breaks";
import { activeRunningLate } from "./doctor-day";
import { istDateString, istDayRange } from "./dates";
import { notifyUser } from "./inbox";

/*
 * Plan G1: the live queue for patients.
 *
 * Patients see their place ("3rd in line, about 20 min") worked out from the
 * doctor's real queue today and how long their visits usually take. Nobody
 * else's name or details leave the server: only counts and token numbers.
 */

/** Visits still to happen today. */
const OPEN: AppointmentStatus[] = [
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
];
/** A booked patient this late who hasn't checked in is not counted ahead of others. */
const NOT_ARRIVED_GRACE_MIN = 20;
/** Fallback and bounds for "how long a visit takes", in minutes. */
const DEFAULT_CONSULT_MIN = 10;
const MIN_CONSULT_MIN = 3;
const MAX_CONSULT_MIN = 45;
/** "You're nearly up": two or fewer ahead and about this soon. */
const NEAR_AHEAD = 2;
const NEAR_WITHIN_MIN = 30;

const MIN = 60_000;

export type LateState = { minutes: number };

export function medianOf(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/* ---------------- The line (pure, tested) ---------------- */

export type QueueRow = {
  id: string;
  status: AppointmentStatus;
  modality: AppointmentModality;
  startsAt: Date;
  tokenNumber: number | null;
  /** Walk-ins are given the next free slot as their time; it is not a promise, so it doesn't hold them back. */
  walkIn?: boolean;
  /** When the current consultation started (IN_CONSULTATION only). */
  consultStartedAt?: Date | null;
};

export type QueueState =
  "with_doctor" | "waiting" | "not_arrived" | "late_not_arrived";

export type QueuePlace = {
  id: string;
  state: QueueState;
  /** 1-based place among those waiting; null while with the doctor. */
  position: number | null;
  ahead: number;
  expectedAt: Date;
  waitMinutes: number;
};

export type LineContext = {
  now: Date;
  consultMinutes: number;
  late?: LateState | null;
  /** Doctor on a short break: until when (null = open-ended). */
  breakUntil?: Date | null;
  onBreak?: boolean;
};

const roundUp5 = (m: number) => Math.max(0, Math.ceil(m / 5) * 5);

/**
 * Everyone's place in one doctor's queue today. The order is the booking
 * order (slot time, then token); walk-ins get their arrival time as their
 * slot, so they fall in where they came. Booked patients who are well past
 * their time and haven't arrived are left out of the count until they do.
 */
export function buildQueueLine(
  rows: QueueRow[],
  ctx: LineContext,
): QueuePlace[] {
  const { now, consultMinutes: avg } = ctx;
  const active = rows.filter(
    (r) => OPEN.includes(r.status) && r.modality !== "HOME_VISIT",
  );
  const withDoctor = active.filter((r) => r.status === "IN_CONSULTATION");
  const lateCut = now.getTime() - NOT_ARRIVED_GRACE_MIN * MIN;
  const isLateNoShowYet = (r: QueueRow) =>
    r.status === "CONFIRMED" &&
    r.modality === "IN_PERSON" &&
    !r.walkIn &&
    r.startsAt.getTime() < lateCut;
  const waiting = active
    .filter((r) => r.status !== "IN_CONSULTATION" && !isLateNoShowYet(r))
    .sort(
      (a, b) =>
        a.startsAt.getTime() - b.startsAt.getTime() ||
        (a.tokenNumber ?? 1e9) - (b.tokenNumber ?? 1e9),
    );
  // Booked patients aren't seen before their slot; walk-ins are seen as soon as the line reaches them.
  const floor = (r: QueueRow) => (r.walkIn ? 0 : r.startsAt.getTime());

  // Time left with the patient being seen now (at least a couple of minutes).
  const current = withDoctor.length
    ? Math.max(
        2,
        Math.max(
          ...withDoctor.map(
            (r) =>
              avg -
              (r.consultStartedAt
                ? (now.getTime() - r.consultStartedAt.getTime()) / MIN
                : 0),
          ),
        ),
      )
    : 0;
  // A timed break pushes everything back to when the doctor returns.
  const resumeAt =
    ctx.onBreak && ctx.breakUntil && ctx.breakUntil > now
      ? ctx.breakUntil
      : now;

  const place = (r: QueueRow, index: number, state: QueueState): QueuePlace => {
    const work = current + index * avg;
    let expected = Math.max(resumeAt.getTime() + work * MIN, floor(r));
    if (ctx.late)
      expected = Math.max(
        expected,
        (r.walkIn ? now.getTime() : r.startsAt.getTime()) +
          ctx.late.minutes * MIN,
      );
    return {
      id: r.id,
      state,
      position: index + 1,
      ahead: index,
      expectedAt: new Date(expected),
      waitMinutes: roundUp5((expected - now.getTime()) / MIN),
    };
  };

  const out: QueuePlace[] = withDoctor.map((r) => ({
    id: r.id,
    state: "with_doctor",
    position: null,
    ahead: 0,
    expectedAt: now,
    waitMinutes: 0,
  }));
  waiting.forEach((r, i) =>
    out.push(
      place(
        r,
        i,
        r.status === "CONFIRMED" && r.modality === "IN_PERSON"
          ? "not_arrived"
          : "waiting",
      ),
    ),
  );
  // Late arrivals join the back of the line once they check in.
  for (const r of active.filter(isLateNoShowYet))
    out.push({ ...place(r, waiting.length, "late_not_arrived") });
  return out;
}

/* ---------------- Reading the queue ---------------- */

/** Usual minutes per visit for a doctor, from the last 30 days of consultations. */
export async function consultMinutesFor(
  db: PrismaClient,
  doctorProfileId: string,
  now = new Date(),
  /** Used until there are a few real visits to learn from; defaults to the doctor's booked slot length. */
  fallback?: number,
): Promise<number> {
  if (fallback == null) {
    const d = await db.doctorProfile.findUnique({
      where: { id: doctorProfileId },
      select: { appointmentDurationMin: true },
    });
    fallback = d?.appointmentDurationMin ?? DEFAULT_CONSULT_MIN;
  }
  const history = await db.appointmentStatusHistory.findMany({
    where: {
      toStatus: { in: ["IN_CONSULTATION", "COMPLETED"] },
      createdAt: { gte: new Date(now.getTime() - 30 * 86_400_000) },
      appointment: { doctorProfileId },
    },
    select: { appointmentId: true, toStatus: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 1200,
  });
  const start = new Map<string, number>();
  const end = new Map<string, number>();
  for (const h of history) {
    const m = h.toStatus === "IN_CONSULTATION" ? start : end;
    if (!m.has(h.appointmentId)) m.set(h.appointmentId, h.createdAt.getTime());
  }
  const durations: number[] = [];
  for (const [id, s] of start) {
    const e = end.get(id);
    if (e && e > s) {
      const m = (e - s) / MIN;
      if (m >= 1 && m <= 120) durations.push(m);
    }
  }
  const mid = durations.length >= 3 ? medianOf(durations) : null;
  return Math.round(
    Math.min(
      MAX_CONSULT_MIN,
      Math.max(MIN_CONSULT_MIN, mid ?? Math.min(20, fallback)),
    ),
  );
}

const doctorQueueSelect = {
  id: true,
  displayName: true,
  slug: true,
  breakStartedAt: true,
  breakUntil: true,
  breakReason: true,
  runningLateMin: true,
  runningLateUntil: true,
  appointmentDurationMin: true,
  user: { select: { name: true } },
} as const;

/** One doctor's queue today: everyone's place plus what the patient screen needs. */
async function doctorLine(
  db: PrismaClient,
  doctorProfileId: string,
  now: Date,
) {
  const doctor = await db.doctorProfile.findUnique({
    where: { id: doctorProfileId },
    select: doctorQueueSelect,
  });
  if (!doctor) return null;
  const { start, end } = istDayRange(istDateString(now));
  const rows = await db.appointment.findMany({
    where: {
      doctorProfileId,
      startsAt: { gte: start, lt: end },
      status: { in: OPEN },
    },
    select: {
      id: true,
      status: true,
      modality: true,
      source: true,
      startsAt: true,
      tokenNumber: true,
      statusHistory: {
        where: { toStatus: "IN_CONSULTATION" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true },
      },
    },
  });
  const brk = activeBreak(doctor, now);
  const lateMin = activeRunningLate(doctor, now);
  const late: LateState | null = lateMin ? { minutes: lateMin } : null;
  const consultMinutes = await consultMinutesFor(
    db,
    doctorProfileId,
    now,
    doctor.appointmentDurationMin ?? DEFAULT_CONSULT_MIN,
  );
  const places = buildQueueLine(
    rows.map((r) => ({
      ...r,
      walkIn: r.source === "WALK_IN",
      consultStartedAt: r.statusHistory[0]?.createdAt ?? null,
    })),
    {
      now,
      consultMinutes,
      late,
      onBreak: !!brk,
      breakUntil: brk?.until ? new Date(brk.until) : null,
    },
  );
  const nowServing = rows
    .filter((r) => r.status === "IN_CONSULTATION")
    .map((r) => r.tokenNumber)
    .filter((t): t is number => t != null);
  return {
    doctor,
    places,
    brk,
    late,
    consultMinutes,
    nowServing,
    waitingCount: places.filter(
      (p) => p.state === "waiting" || p.state === "not_arrived",
    ).length,
  };
}

export type LiveQueueVisit = {
  appointmentId: string;
  doctorName: string;
  forName: string | null;
  startsAt: string;
  status: AppointmentStatus;
  modality: AppointmentModality;
  tokenNumber: number | null;
  state: QueueState;
  position: number | null;
  ahead: number;
  expectedAt: string;
  waitMinutes: number;
  /** Token numbers with the doctor right now. */
  nowServing: number[];
  /** Everyone still waiting for this doctor (including this visit). */
  waitingCount: number;
  consultMinutes: number;
  late: { minutes: number } | null;
  onBreak: { until: string | null } | null;
};

/** The signed-in account's visits today (self and family), each with its live place in the queue. */
export async function patientLiveQueue(
  db: PrismaClient,
  userId: string,
  now = new Date(),
  appointmentId?: string,
): Promise<{ visits: LiveQueueVisit[]; checkedAt: string }> {
  const { start, end } = istDayRange(istDateString(now));
  const mine = await db.appointment.findMany({
    where: {
      patientUserId: userId,
      ...(appointmentId ? { id: appointmentId } : {}),
      startsAt: { gte: start, lt: end },
      status: { in: OPEN },
      modality: { not: "HOME_VISIT" },
    },
    select: {
      id: true,
      doctorProfileId: true,
      startsAt: true,
      status: true,
      modality: true,
      tokenNumber: true,
      familyMember: { select: { fullName: true } },
    },
    orderBy: { startsAt: "asc" },
  });
  const lines = new Map<string, Awaited<ReturnType<typeof doctorLine>>>();
  for (const id of new Set(mine.map((a) => a.doctorProfileId)))
    lines.set(id, await doctorLine(db, id, now));
  const visits: LiveQueueVisit[] = [];
  for (const a of mine) {
    const line = lines.get(a.doctorProfileId);
    const p = line?.places.find((x) => x.id === a.id);
    if (!line || !p) continue;
    visits.push({
      appointmentId: a.id,
      doctorName: line.doctor.displayName?.trim() || line.doctor.user.name,
      forName: a.familyMember?.fullName ?? null,
      startsAt: a.startsAt.toISOString(),
      status: a.status,
      modality: a.modality,
      tokenNumber: a.tokenNumber,
      state: p.state,
      position: p.position,
      ahead: p.ahead,
      expectedAt: p.expectedAt.toISOString(),
      waitMinutes: p.waitMinutes,
      nowServing: line.nowServing,
      waitingCount: line.waitingCount,
      consultMinutes: line.consultMinutes,
      late: line.late,
      onBreak: line.brk ? { until: line.brk.until } : null,
    });
  }
  return { visits, checkedAt: now.toISOString() };
}

/* ---------------- "You're nearly up" ---------------- */

const clock = (d: Date) =>
  d.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

/**
 * After the queue moves: tell each patient who now has two or fewer ahead
 * (and is due within about half an hour) that their turn is close. Once per visit.
 */
export async function notifyQueueNear(
  db: PrismaClient,
  doctorProfileId: string,
  now = new Date(),
): Promise<number> {
  const line = await doctorLine(db, doctorProfileId, now);
  if (!line || line.brk) return 0;
  const near = line.places.filter(
    (p) =>
      (p.state === "waiting" || p.state === "not_arrived") &&
      p.ahead <= NEAR_AHEAD &&
      p.waitMinutes <= NEAR_WITHIN_MIN,
  );
  if (!near.length) return 0;
  const appts = await db.appointment.findMany({
    where: { id: { in: near.map((p) => p.id) }, queueNearSentAt: null },
    select: { id: true, patientUserId: true },
  });
  const name = line.doctor.displayName?.trim() || line.doctor.user.name;
  let sent = 0;
  for (const a of appts) {
    // Claim first, so two desks moving the queue at once send one notice.
    const claimed = await db.appointment.updateMany({
      where: { id: a.id, queueNearSentAt: null },
      data: { queueNearSentAt: now },
    });
    if (claimed.count !== 1) continue;
    const p = near.find((x) => x.id === a.id)!;
    const title =
      p.ahead === 0
        ? `You're next for ${name}`
        : `${p.ahead} ${p.ahead === 1 ? "person" : "people"} ahead of you for ${name}`;
    const body =
      p.state === "not_arrived"
        ? `Your turn is close, around ${clock(p.expectedAt)}. Please reach the clinic and check in at the desk.`
        : `Your turn is close, around ${clock(p.expectedAt)}. Please stay near the consultation room.`;
    await notifyUser(
      db,
      {
        userId: a.patientUserId,
        kind: "appointment",
        title,
        body,
        href: `/patient/visit/${a.id}`,
      },
      { now },
    ).catch(() => undefined);
    sent += 1;
  }
  return sent;
}

/* ---------------- Waiting times ---------------- */

export type WaitStats = {
  today: { avgMinutes: number | null; seen: number };
  lastWeek: { avgMinutes: number | null; seen: number };
  /** Change against the last 7 days, in minutes (negative = shorter waits). */
  change: number | null;
};

/**
 * Average wait for in-person visits: from the later of arrival and slot time
 * to the start of the consultation. Today against the previous 7 days.
 */
export async function waitStats(
  db: PrismaClient,
  scope: { doctorProfileId: string } | { clinicId: string },
  now = new Date(),
): Promise<WaitStats> {
  const today = istDayRange(istDateString(now));
  const weekStart = istDayRange(istDateString(now, -7)).start;
  const rows = await db.appointment.findMany({
    where: {
      ...("doctorProfileId" in scope
        ? { doctorProfileId: scope.doctorProfileId }
        : { clinicBranch: { clinicId: scope.clinicId } }),
      modality: "IN_PERSON",
      checkedInAt: { not: null },
      startsAt: { gte: weekStart, lt: today.end },
      status: { in: ["IN_CONSULTATION", "COMPLETED"] },
    },
    select: {
      startsAt: true,
      checkedInAt: true,
      statusHistory: {
        where: { toStatus: "IN_CONSULTATION" },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { createdAt: true },
      },
    },
    take: 5000,
  });
  const todays: number[] = [];
  const week: number[] = [];
  for (const r of rows) {
    const called = r.statusHistory[0]?.createdAt;
    if (!called || !r.checkedInAt) continue;
    const from = Math.max(r.checkedInAt.getTime(), r.startsAt.getTime());
    const wait = Math.max(0, (called.getTime() - from) / MIN);
    if (wait > 360) continue;
    (r.startsAt >= today.start ? todays : week).push(wait);
  }
  const avg = (xs: number[]) =>
    xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
  const t = avg(todays);
  const w = avg(week);
  return {
    today: { avgMinutes: t, seen: todays.length },
    lastWeek: { avgMinutes: w, seen: week.length },
    change: t != null && w != null ? t - w : null,
  };
}
