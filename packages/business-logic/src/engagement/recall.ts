import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { formatIstDate } from "../utils/date-format";
import { istDateString } from "./dates";
import { notifyUser } from "./inbox";
import { daysFromDuration } from "./medicines";

/**
 * Recall list: patients who should come back but have not booked.
 * - follow_up: the doctor set a follow-up date and it has passed.
 * - feeling_worse: the patient answered "worse" to the after-visit check-in.
 * - medicines_ending: a course of 4 weeks or more ends within a week (or ended
 *   in the last two weeks).
 * A patient with a later visit to the same doctor drops off the list.
 */

export const RECALL_REASONS = [
  "feeling_worse",
  "follow_up",
  "medicines_ending",
] as const;
export type RecallReason = (typeof RECALL_REASONS)[number];

export type RecallScope = { doctorProfileId: string } | { clinicId: string };

export type RecallRow = {
  appointmentId: string;
  patientName: string;
  phone: string | null;
  doctorName: string;
  doctorSlug: string;
  lastVisitAt: string;
  reasons: Array<{ reason: RecallReason; date: string; detail: string }>;
  remindedAt: string | null;
};

const DAY = 86400_000;
const LONG_COURSE_DAYS = 28;
export const REMIND_GAP_DAYS = 7;
const LIVE = [
  "HELD",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
] as const;

function scopeAppt(scope: RecallScope): Prisma.AppointmentWhereInput {
  return "clinicId" in scope
    ? { clinicBranch: { clinicId: scope.clinicId } }
    : { doctorProfileId: scope.doctorProfileId };
}

const apptSelect = {
  id: true,
  startsAt: true,
  patientUserId: true,
  familyMemberId: true,
  doctorProfileId: true,
  patient: { select: { name: true, phone: true } },
  familyMember: { select: { fullName: true } },
  doctor: {
    select: { slug: true, displayName: true, user: { select: { name: true } } },
  },
} satisfies Prisma.AppointmentSelect;
type Appt = Prisma.AppointmentGetPayload<{ select: typeof apptSelect }>;

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const nice = (iso: string) => formatIstDate(`${iso.slice(0, 10)}T06:00:00Z`);

export async function recallList(
  db: PrismaClient,
  scope: RecallScope,
  opts: { reason?: string | null; now?: Date } = {},
): Promise<RecallRow[]> {
  const now = opts.now ?? new Date();
  const today = istDateString(now);
  const found = new Map<
    string,
    { appt: Appt; reasons: RecallRow["reasons"] }
  >();
  const add = (
    appt: Appt,
    reason: RecallReason,
    date: string,
    detail: string,
  ) => {
    const cur = found.get(appt.id) ?? { appt, reasons: [] };
    if (!cur.reasons.some((r) => r.reason === reason))
      cur.reasons.push({ reason, date, detail });
    found.set(appt.id, cur);
  };

  // 1. Overdue follow-ups (follow-ups close themselves when the patient books).
  const followUps = await db.followUp.findMany({
    where: {
      status: "OPEN",
      dueDate: {
        lt: new Date(`${today}T00:00:00Z`),
        gte: new Date(now.getTime() - 180 * DAY),
      },
      appointmentId: { not: null },
      ...("doctorProfileId" in scope
        ? { doctorProfileId: scope.doctorProfileId }
        : {}),
    },
    orderBy: { dueDate: "asc" },
    take: 400,
  });
  if (followUps.length) {
    const appts = await db.appointment.findMany({
      where: {
        id: { in: followUps.map((f) => f.appointmentId!) },
        ...scopeAppt(scope),
      },
      select: apptSelect,
    });
    const byId = new Map(appts.map((a) => [a.id, a]));
    for (const f of followUps) {
      const a = byId.get(f.appointmentId!);
      if (!a) continue;
      const due = ymd(f.dueDate);
      add(
        a,
        "follow_up",
        due,
        `Follow-up was due ${nice(due)}${f.note ? ` · ${f.note}` : ""}`,
      );
    }
  }

  // 2. Not feeling better after the visit.
  const worse = await db.appointment.findMany({
    where: {
      ...scopeAppt(scope),
      feelingResponse: "worse",
      feelingAnsweredAt: { gte: new Date(now.getTime() - 30 * DAY) },
    },
    select: { ...apptSelect, feelingAnsweredAt: true },
    take: 200,
  });
  for (const a of worse) {
    const at = a.feelingAnsweredAt!.toISOString();
    add(
      a,
      "feeling_worse",
      at,
      `Said they were not feeling better on ${nice(at)}`,
    );
  }

  // 3. Long courses of medicine running out.
  const rx = await db.prescription.findMany({
    where: {
      signedAt: { gte: new Date(now.getTime() - 200 * DAY), lte: now },
      appointment: scopeAppt(scope),
    },
    select: {
      signedAt: true,
      items: { select: { medicineName: true, duration: true } },
      appointment: { select: apptSelect },
    },
    take: 1000,
  });
  for (const p of rx) {
    let best: { name: string; end: Date } | null = null;
    for (const it of p.items) {
      const days = daysFromDuration(it.duration);
      if (!days || days < LONG_COURSE_DAYS) continue;
      const end = new Date(p.signedAt!.getTime() + days * DAY);
      if (!best || end > best.end) best = { name: it.medicineName, end };
    }
    if (!best) continue;
    const ms = best.end.getTime() - now.getTime();
    if (ms > 7 * DAY || ms < -14 * DAY) continue;
    const end = istDateString(best.end);
    add(
      p.appointment,
      "medicines_ending",
      end,
      `${best.name} ${ms >= 0 ? "runs out" : "ran out"} on ${nice(end)}`,
    );
  }

  if (!found.size) return [];

  // Drop patients who already have a later visit with the same doctor.
  const entries = [...found.values()];
  const later = await db.appointment.findMany({
    where: {
      status: { in: [...LIVE] },
      OR: entries.map(({ appt }) => ({
        doctorProfileId: appt.doctorProfileId,
        patientUserId: appt.patientUserId,
        familyMemberId: appt.familyMemberId,
        startsAt: { gt: appt.startsAt },
      })),
    },
    select: {
      doctorProfileId: true,
      patientUserId: true,
      familyMemberId: true,
      startsAt: true,
    },
  });
  const hasLater = ({ appt }: (typeof entries)[number]) =>
    later.some(
      (l) =>
        l.doctorProfileId === appt.doctorProfileId &&
        l.patientUserId === appt.patientUserId &&
        l.familyMemberId === appt.familyMemberId &&
        l.startsAt > appt.startsAt,
    );

  const reminded = await db.recallReminder.findMany({
    where: { appointmentId: { in: entries.map((e) => e.appt.id) } },
    orderBy: { sentAt: "desc" },
    select: { appointmentId: true, sentAt: true },
  });
  const lastReminder = new Map<string, Date>();
  for (const r of reminded)
    if (!lastReminder.has(r.appointmentId))
      lastReminder.set(r.appointmentId, r.sentAt);

  const rank = (r: RecallReason) => RECALL_REASONS.indexOf(r);
  const rows = entries
    .filter((e) => !hasLater(e))
    .map(({ appt, reasons }): RecallRow => ({
      appointmentId: appt.id,
      patientName: appt.familyMember?.fullName ?? appt.patient.name,
      phone: appt.patient.phone,
      doctorName: appt.doctor.displayName?.trim() || appt.doctor.user.name,
      doctorSlug: appt.doctor.slug,
      lastVisitAt: appt.startsAt.toISOString(),
      reasons: reasons.sort((a, b) => rank(a.reason) - rank(b.reason)),
      remindedAt: lastReminder.get(appt.id)?.toISOString() ?? null,
    }))
    .sort(
      (a, b) =>
        rank(a.reasons[0]!.reason) - rank(b.reasons[0]!.reason) ||
        a.reasons[0]!.date.localeCompare(b.reasons[0]!.date),
    );

  const reason = RECALL_REASONS.find((r) => r === opts.reason);
  return reason
    ? rows.filter((r) => r.reasons.some((x) => x.reason === reason))
    : rows;
}

export function recallCounts(
  rows: RecallRow[],
): Record<RecallReason | "all", number> {
  const out = {
    all: rows.length,
    feeling_worse: 0,
    follow_up: 0,
    medicines_ending: 0,
  };
  for (const r of rows) for (const x of r.reasons) out[x.reason] += 1;
  return out;
}

export const RECALL_MESSAGE: Record<
  RecallReason,
  (doctor: string, date: string) => { title: string; body: string }
> = {
  feeling_worse: (doctor) => ({
    title: `${doctor} would like to see you again`,
    body: "You said you were not feeling better after your visit. Book a follow-up so the doctor can check on you.",
  }),
  follow_up: (doctor, date) => ({
    title: `Time for your follow-up with ${doctor}`,
    body: `Your doctor asked to see you again around ${nice(date)}. Book a visit when it suits you.`,
  }),
  medicines_ending: (doctor, date) => ({
    title: "Your medicines are running out",
    body: `Your course from ${doctor} ends on ${nice(date)}. Book a visit before you stop or restart it.`,
  }),
};

/** Send the patient a "time to come back" message with a booking link. Once a week per visit. */
export async function sendRecallReminder(
  db: PrismaClient,
  actorUserId: string,
  scope: RecallScope,
  appointmentId: string,
  now = new Date(),
): Promise<{ sentAt: string; reason: RecallReason }> {
  const rows = await recallList(db, scope, { now });
  const row = rows.find((r) => r.appointmentId === appointmentId);
  if (!row)
    throw new AuthorizationError(
      "NOT_FOUND",
      "This patient is not on the recall list.",
      404,
    );
  if (
    row.remindedAt &&
    now.getTime() - new Date(row.remindedAt).getTime() < REMIND_GAP_DAYS * DAY
  ) {
    throw new AuthorizationError(
      "RECALL_RECENT",
      `Already reminded on ${nice(row.remindedAt)}. You can send another a week later.`,
      429,
    );
  }
  const top = row.reasons[0]!;
  const appt = await db.appointment.findUniqueOrThrow({
    where: { id: appointmentId },
    select: { patientUserId: true, doctorProfileId: true },
  });
  const msg = RECALL_MESSAGE[top.reason](row.doctorName, top.date);
  await notifyUser(
    db,
    {
      userId: appt.patientUserId,
      kind: "appointment",
      ...msg,
      href: `/book/${row.doctorSlug}`,
    },
    { now },
  );
  await db.recallReminder.create({
    data: {
      appointmentId,
      doctorProfileId: appt.doctorProfileId,
      reason: top.reason,
      sentByUserId: actorUserId,
      sentAt: now,
    },
  });
  if (row.reasons.some((r) => r.reason === "follow_up")) {
    await db.followUp.updateMany({
      where: { appointmentId, status: "OPEN" },
      data: { remindedAt: now },
    });
  }
  return { sentAt: now.toISOString(), reason: top.reason };
}
