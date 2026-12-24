import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getMemberClinic } from "./service";
import { assertClinicPermission } from "./permissions";
import { istDateString, istDayRange } from "../engagement/dates";

/**
 * Clinic day operations:
 * - Attendance: each staff member checks in and out; the owner compares it
 *   with the roster (on time, late, absent, not rostered).
 * - Day close: the desk records fees taken in hand (cash, UPI, card) against
 *   visits; at the end of the day someone counts the cash drawer and closes
 *   the day. A closed day takes no more desk entries unless the owner reopens it.
 */

const LATE_GRACE_MIN = 10;
const DAY = 86_400_000;
const isoDay = (d: unknown): d is string =>
  typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
const asDate = (d: string) => new Date(`${d}T00:00:00Z`);
const istMinutes = (at: Date) =>
  Math.floor(((at.getTime() + 5.5 * 3_600_000) % DAY) / 60_000);

function fail(code: string, message: string, status: number): never {
  throw new AuthorizationError(code, message, status);
}

async function memberOf(db: PrismaClient, userId: string) {
  const clinic = await getMemberClinic(db, userId);
  if (!clinic) fail("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  const m = await db.clinicMembership.findUnique({
    where: { clinicId_userId: { clinicId: clinic.id, userId } },
    select: { role: true },
  });
  return { clinic, isOwner: m?.role === "OWNER" };
}

/* ---------------- Attendance ---------------- */

export type AttendanceState =
  "on_time" | "late" | "absent" | "not_rostered" | "upcoming" | "off";

/** Pure: compare one person's shifts and check-in for a day. */
export function attendanceState(
  shifts: Array<{ startMin: number; endMin: number }>,
  checkIn: Date | null,
  isToday: boolean,
  nowMin: number,
  isPast: boolean,
): { state: AttendanceState; lateMin: number } {
  const first = [...shifts].sort((a, b) => a.startMin - b.startMin)[0];
  if (!first) return { state: checkIn ? "not_rostered" : "off", lateMin: 0 };
  if (!checkIn) {
    if (isPast || (isToday && nowMin >= first.startMin + LATE_GRACE_MIN))
      return { state: "absent", lateMin: 0 };
    return { state: "upcoming", lateMin: 0 };
  }
  const late = istMinutes(checkIn) - first.startMin;
  return late > LATE_GRACE_MIN
    ? { state: "late", lateMin: late }
    : { state: "on_time", lateMin: 0 };
}

/** The signed-in staff member's own status today, for the check-in card. */
export async function myAttendance(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const { clinic } = await memberOf(db, userId);
  const today = istDateString(now);
  const [row, shifts] = await Promise.all([
    db.staffAttendance.findUnique({
      where: {
        clinicId_userId_date: {
          clinicId: clinic.id,
          userId,
          date: asDate(today),
        },
      },
    }),
    db.staffShift.findMany({
      where: { clinicId: clinic.id, userId, date: asDate(today) },
      orderBy: { startMin: "asc" },
      select: { startMin: true, endMin: true },
    }),
  ]);
  return {
    date: today,
    shifts,
    checkInAt: row?.checkInAt.toISOString() ?? null,
    checkOutAt: row?.checkOutAt?.toISOString() ?? null,
  };
}

export async function checkIn(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const { clinic } = await memberOf(db, userId);
  const date = asDate(istDateString(now));
  const existing = await db.staffAttendance.findUnique({
    where: { clinicId_userId_date: { clinicId: clinic.id, userId, date } },
  });
  if (existing)
    fail("ALREADY_CHECKED_IN", "You already checked in today.", 409);
  try {
    await db.staffAttendance.create({
      data: { clinicId: clinic.id, userId, date, checkInAt: now },
    });
  } catch {
    // Two taps at once: the second hits the one-per-day unique index.
    fail("ALREADY_CHECKED_IN", "You already checked in today.", 409);
  }
  return myAttendance(db, userId, now);
}

export async function checkOut(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const { clinic } = await memberOf(db, userId);
  const date = asDate(istDateString(now));
  const done = await db.staffAttendance.updateMany({
    where: { clinicId: clinic.id, userId, date, checkOutAt: null },
    data: { checkOutAt: now },
  });
  if (!done.count) {
    const row = await db.staffAttendance.findUnique({
      where: { clinicId_userId_date: { clinicId: clinic.id, userId, date } },
      select: { checkOutAt: true },
    });
    if (row?.checkOutAt)
      fail("ALREADY_CHECKED_OUT", "You already checked out today.", 409);
    fail("NOT_CHECKED_IN", "Check in first.", 409);
  }
  return myAttendance(db, userId, now);
}

/** Owner's view: everyone on the clinic for one day, roster against check-ins. */
export async function attendanceDay(
  db: PrismaClient,
  userId: string,
  day?: unknown,
  now = new Date(),
) {
  const { clinic, isOwner } = await memberOf(db, userId);
  if (!isOwner)
    fail(
      "FORBIDDEN",
      "Only the clinic owner can see everyone's attendance.",
      403,
    );
  const today = istDateString(now);
  const date = isoDay(day) ? day : today;
  const [members, shifts, rows] = await Promise.all([
    db.clinicMembership.findMany({
      where: { clinicId: clinic.id },
      select: { userId: true, role: true, user: { select: { name: true } } },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    }),
    db.staffShift.findMany({
      where: { clinicId: clinic.id, date: asDate(date) },
      select: { userId: true, startMin: true, endMin: true },
      orderBy: { startMin: "asc" },
    }),
    db.staffAttendance.findMany({
      where: { clinicId: clinic.id, date: asDate(date) },
    }),
  ]);
  const nowMin = istMinutes(now);
  const people = members.map((m) => {
    const mine = shifts.filter((s) => s.userId === m.userId);
    const row = rows.find((r) => r.userId === m.userId) ?? null;
    const st = attendanceState(
      mine,
      row?.checkInAt ?? null,
      date === today,
      nowMin,
      date < today,
    );
    const workedMin = row
      ? Math.round(
          ((
            row.checkOutAt ?? (date === today ? now : row.checkInAt)
          ).getTime() -
            row.checkInAt.getTime()) /
            60_000,
        )
      : 0;
    return {
      userId: m.userId,
      name: m.user.name ?? "Staff",
      role: m.role,
      shifts: mine.map((s) => ({ startMin: s.startMin, endMin: s.endMin })),
      checkInAt: row?.checkInAt.toISOString() ?? null,
      checkOutAt: row?.checkOutAt?.toISOString() ?? null,
      workedMin: Math.max(0, workedMin),
      ...st,
    };
  });
  const count = (s: AttendanceState) =>
    people.filter((p) => p.state === s).length;
  const prev = new Date(asDate(date).getTime() - DAY)
    .toISOString()
    .slice(0, 10);
  const next = new Date(asDate(date).getTime() + DAY)
    .toISOString()
    .slice(0, 10);
  return {
    date,
    today,
    prev,
    next: next <= today ? next : null,
    people: people.filter((p) => p.state !== "off" || p.checkInAt),
    offCount: people.filter((p) => p.state === "off" && !p.checkInAt).length,
    summary: {
      onTime: count("on_time"),
      late: count("late"),
      absent: count("absent"),
      notRostered: count("not_rostered"),
      upcoming: count("upcoming"),
    },
  };
}

/* ---------------- Desk payments and day close ---------------- */

const METHODS = ["CASH", "UPI", "CARD"] as const;
type Method = (typeof METHODS)[number];

/**
 * Run `fn` holding the clinic's lock for one IST day, so a desk entry, a void,
 * a close or a reopen never interleaves with another one for the same day.
 */
async function dayLocked<T>(
  db: PrismaClient,
  clinicId: string,
  date: string,
  fn: (tx: PrismaClient) => Promise<T>,
): Promise<T> {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`dayclose:${clinicId}:${date}`}))`;
      return fn(tx as unknown as PrismaClient);
    },
    { timeout: 20_000 },
  );
}

async function assertOpen(db: PrismaClient, clinicId: string, date: string) {
  const closed = await db.dayClose.findUnique({
    where: { clinicId_date: { clinicId, date: asDate(date) } },
    select: { id: true },
  });
  if (closed)
    fail(
      "DAY_CLOSED",
      "This day is closed. Ask the owner to reopen it to make changes.",
      409,
    );
}

export async function recordDeskPayment(
  db: PrismaClient,
  userId: string,
  input: {
    appointmentId?: unknown;
    label?: unknown;
    amountPaise?: unknown;
    method?: unknown;
  },
  now = new Date(),
) {
  const { clinic } = await memberOf(db, userId);
  await assertClinicPermission(db, userId, clinic.id, "queue:manage");
  const amount = Number(input.amountPaise);
  if (!Number.isInteger(amount) || amount < 100 || amount > 10_000_000)
    fail("VALIDATION_ERROR", "Enter an amount from ₹1 to ₹1,00,000.", 400);
  const method = String(input.method ?? "") as Method;
  if (!METHODS.includes(method))
    fail("VALIDATION_ERROR", "Choose cash, UPI or card.", 400);
  const today = istDateString(now);
  let appointmentId: string | null = null;
  let label: string | null =
    typeof input.label === "string"
      ? input.label.trim().slice(0, 80) || null
      : null;
  if (typeof input.appointmentId === "string" && input.appointmentId) {
    const { start, end } = istDayRange(today);
    const a = await db.appointment.findFirst({
      where: {
        id: input.appointmentId,
        startsAt: { gte: start, lt: end },
        OR: [
          { clinicBranch: { clinicId: clinic.id } },
          { association: { clinicId: clinic.id } },
        ],
      },
      select: { id: true },
    });
    if (!a) fail("NOT_FOUND", "That visit isn't on today's list.", 404);
    appointmentId = a.id;
  } else if (!label) {
    fail("VALIDATION_ERROR", "Pick a visit or write who paid.", 400);
  }
  const row = await dayLocked(db, clinic.id, today, async (tx) => {
    await assertOpen(tx, clinic.id, today);
    return tx.deskPayment.create({
      data: {
        clinicId: clinic.id,
        appointmentId,
        label,
        amountPaise: amount,
        method,
        date: asDate(today),
        collectedById: userId,
        createdAt: now,
      },
    });
  });
  await db.auditLog.create({
    data: {
      actorId: userId,
      action: "desk_payment.recorded",
      entityType: "desk_payment",
      entityId: row.id,
      metadata: { amountPaise: amount, method, appointmentId },
    },
  });
  return { id: row.id };
}

export async function voidDeskPayment(
  db: PrismaClient,
  userId: string,
  id: string,
  now = new Date(),
) {
  const { clinic } = await memberOf(db, userId);
  await assertClinicPermission(db, userId, clinic.id, "queue:manage");
  const row = await db.deskPayment.findUnique({ where: { id } });
  if (!row || row.clinicId !== clinic.id || row.voidedAt)
    fail("NOT_FOUND", "Entry not found.", 404);
  const day = row.date.toISOString().slice(0, 10);
  await dayLocked(db, clinic.id, day, async (tx) => {
    await assertOpen(tx, clinic.id, day);
    const done = await tx.deskPayment.updateMany({
      where: { id, voidedAt: null },
      data: { voidedAt: now, voidedById: userId },
    });
    if (!done.count) fail("NOT_FOUND", "Entry not found.", 404);
  });
  await db.auditLog.create({
    data: {
      actorId: userId,
      action: "desk_payment.voided",
      entityType: "desk_payment",
      entityId: id,
      metadata: { amountPaise: row.amountPaise, method: row.method },
    },
  });
  return { ok: true as const };
}

/** Pure: totals by method. */
export function deskTotals(
  rows: Array<{ amountPaise: number; method: string }>,
) {
  const t = { cashPaise: 0, upiPaise: 0, cardPaise: 0 };
  for (const r of rows) {
    if (r.method === "CASH") t.cashPaise += r.amountPaise;
    else if (r.method === "UPI") t.upiPaise += r.amountPaise;
    else if (r.method === "CARD") t.cardPaise += r.amountPaise;
  }
  return t;
}

/** The day's money: visits with what was paid (online or at the desk), the desk entries, and the close if done. */
export async function cashDay(
  db: PrismaClient,
  userId: string,
  day?: unknown,
  now = new Date(),
) {
  const { clinic, isOwner } = await memberOf(db, userId);
  const membership = await db.clinicMembership.findUnique({
    where: { clinicId_userId: { clinicId: clinic.id, userId } },
    select: { role: true, permissions: true },
  });
  const canRecord =
    isOwner || Boolean(membership?.permissions.includes("queue:manage"));
  if (!canRecord && !membership?.permissions.includes("billing:read"))
    fail("FORBIDDEN", "You need front-desk or billing access.", 403);
  const today = istDateString(now);
  const date = isoDay(day) && day <= today ? day : today;
  const { start, end } = istDayRange(date);
  const scope = {
    OR: [
      { clinicBranch: { clinicId: clinic.id } },
      { association: { clinicId: clinic.id } },
    ],
  };
  const [visits, desk, online, close, staff] = await Promise.all([
    db.appointment.findMany({
      where: {
        ...scope,
        startsAt: { gte: start, lt: end },
        status: {
          in: [
            "CONFIRMED",
            "PENDING_CONFIRMATION",
            "CHECKED_IN",
            "IN_CONSULTATION",
            "COMPLETED",
            "NO_SHOW",
          ],
        },
      },
      select: {
        id: true,
        startsAt: true,
        status: true,
        feePaise: true,
        paymentStatus: true,
        tokenNumber: true,
        patient: { select: { name: true } },
        familyMember: { select: { fullName: true } },
        doctor: {
          select: { displayName: true, user: { select: { name: true } } },
        },
      },
      orderBy: { startsAt: "asc" },
    }),
    db.deskPayment.findMany({
      where: { clinicId: clinic.id, date: asDate(date) },
      orderBy: { createdAt: "asc" },
    }),
    db.payment.findMany({
      where: {
        purpose: "APPOINTMENT",
        status: { in: ["PAID", "PARTIALLY_REFUNDED"] },
        paidAt: { gte: start, lt: end },
        appointment: scope,
      },
      select: { amountPaise: true, appointmentId: true },
    }),
    db.dayClose.findUnique({
      where: { clinicId_date: { clinicId: clinic.id, date: asDate(date) } },
    }),
    db.user.findMany({
      where: { clinicMemberships: { some: { clinicId: clinic.id } } },
      select: { id: true, name: true },
    }),
  ]);
  const live = desk.filter((d) => !d.voidedAt);
  const totals = deskTotals(live);
  const onlinePaise = online.reduce((s, p) => s + p.amountPaise, 0);
  const nameOf = (id: string | null) =>
    staff.find((u) => u.id === id)?.name ?? "Staff";
  return {
    clinic: { name: clinic.name },
    date,
    today,
    prev: new Date(asDate(date).getTime() - DAY).toISOString().slice(0, 10),
    next:
      date < today
        ? new Date(asDate(date).getTime() + DAY).toISOString().slice(0, 10)
        : null,
    canRecord: canRecord && !close && date === today,
    canClose: canRecord && !close,
    canReopen: isOwner && Boolean(close),
    totals: {
      ...totals,
      onlinePaise,
      deskPaise: totals.cashPaise + totals.upiPaise + totals.cardPaise,
    },
    visits: visits.map((v) => {
      const paidDesk = live
        .filter((d) => d.appointmentId === v.id)
        .reduce((s, d) => s + d.amountPaise, 0);
      const paidOnline =
        v.paymentStatus === "PAID" ||
        online.some((p) => p.appointmentId === v.id);
      return {
        id: v.id,
        time: v.startsAt.toISOString(),
        status: v.status,
        token: v.tokenNumber,
        patient: v.familyMember?.fullName ?? v.patient.name ?? "Patient",
        doctor: v.doctor.displayName ?? v.doctor.user.name ?? "Doctor",
        feePaise: v.feePaise,
        paidOnline,
        paidDeskPaise: paidDesk,
      };
    }),
    entries: desk.map((d) => ({
      id: d.id,
      appointmentId: d.appointmentId,
      label: d.label,
      amountPaise: d.amountPaise,
      method: d.method,
      at: d.createdAt.toISOString(),
      by: nameOf(d.collectedById),
      voided: Boolean(d.voidedAt),
    })),
    close: close
      ? {
          countedCashPaise: close.countedCashPaise,
          differencePaise: close.differencePaise,
          note: close.note,
          closedAt: close.closedAt.toISOString(),
          by: nameOf(close.closedById),
        }
      : null,
  };
}

export async function closeDay(
  db: PrismaClient,
  userId: string,
  input: { date?: unknown; countedCashPaise?: unknown; note?: unknown },
  now = new Date(),
) {
  const { clinic } = await memberOf(db, userId);
  await assertClinicPermission(db, userId, clinic.id, "queue:manage");
  const today = istDateString(now);
  const date = isoDay(input.date) && input.date <= today ? input.date : today;
  const counted = Number(input.countedCashPaise);
  if (!Number.isInteger(counted) || counted < 0 || counted > 100_000_000)
    fail("VALIDATION_ERROR", "Enter the cash counted in the drawer.", 400);
  const note =
    typeof input.note === "string"
      ? input.note.trim().slice(0, 300) || null
      : null;
  // Totals and the close are taken under the day lock, so no entry slips in between.
  const difference = await dayLocked(db, clinic.id, date, async (tx) => {
    const view = await cashDay(tx, userId, date, now);
    if (view.close) fail("DAY_CLOSED", "This day is already closed.", 409);
    const difference = counted - view.totals.cashPaise;
    if (difference !== 0 && !note)
      fail(
        "VALIDATION_ERROR",
        "The count doesn't match. Add a note explaining the difference.",
        400,
      );
    await tx.dayClose.create({
      data: {
        clinicId: clinic.id,
        date: asDate(date),
        cashPaise: view.totals.cashPaise,
        upiPaise: view.totals.upiPaise,
        cardPaise: view.totals.cardPaise,
        onlinePaise: view.totals.onlinePaise,
        countedCashPaise: counted,
        differencePaise: difference,
        visits: view.visits.filter((v) => v.status === "COMPLETED").length,
        note,
        closedById: userId,
        closedAt: now,
      },
    });
    return difference;
  });
  await db.auditLog.create({
    data: {
      actorId: userId,
      action: "day_close.closed",
      entityType: "clinic",
      entityId: clinic.id,
      metadata: { date, counted, difference },
    },
  });
  return cashDay(db, userId, date, now);
}

export async function reopenDay(
  db: PrismaClient,
  userId: string,
  input: { date?: unknown },
  now = new Date(),
) {
  const { clinic, isOwner } = await memberOf(db, userId);
  if (!isOwner)
    fail("FORBIDDEN", "Only the clinic owner can reopen a day.", 403);
  if (!isoDay(input.date)) fail("VALIDATION_ERROR", "Choose a day.", 400);
  const day = input.date;
  const gone = await dayLocked(db, clinic.id, day, (tx) =>
    tx.dayClose.deleteMany({
      where: { clinicId: clinic.id, date: asDate(day) },
    }),
  );
  if (!gone.count) fail("NOT_FOUND", "That day isn't closed.", 404);
  await db.auditLog.create({
    data: {
      actorId: userId,
      action: "day_close.reopened",
      entityType: "clinic",
      entityId: clinic.id,
      metadata: { date: input.date },
    },
  });
  return cashDay(db, userId, input.date, now);
}
