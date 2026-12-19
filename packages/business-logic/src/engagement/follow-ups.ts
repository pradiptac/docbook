import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString } from "./dates";
import { notifyUser } from "./inbox";

export type FollowUpDto = {
  id: string;
  dueDate: string;
  note: string | null;
  status: "OPEN" | "BOOKED" | "DISMISSED";
  appointmentId: string | null;
  doctor: { slug: string; name: string; speciality: string | null };
  patientName: string;
  overdue: boolean;
};

function fmtDay(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(dateOnly(iso));
}

async function doctorForUser(db: PrismaClient, userId: string) {
  const doctor = await db.doctorProfile.findUnique({
    where: { userId },
    select: { id: true, slug: true, displayName: true, user: { select: { name: true } } },
  });
  if (!doctor) {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "Start doctor onboarding first.", 404);
  }
  return doctor;
}

/**
 * Doctor advises a revisit for an appointment. One follow-up per appointment;
 * setting it again moves the date. `inDays` 1–365 or an explicit `dueDate`.
 */
export async function setFollowUp(
  db: PrismaClient,
  doctorUserId: string,
  input: { appointmentId: string; inDays?: number; dueDate?: string; note?: string | null },
  now = new Date(),
): Promise<FollowUpDto> {
  const doctor = await doctorForUser(db, doctorUserId);
  const appt = await db.appointment.findFirst({
    where: { id: input.appointmentId, doctorProfileId: doctor.id },
    select: { id: true, patientUserId: true, familyMemberId: true },
  });
  if (!appt) {
    throw new AuthorizationError("NOT_FOUND", "Appointment not found.", 404);
  }
  let due: string;
  if (input.dueDate) {
    due = input.dueDate;
    dateOnly(due);
  } else {
    const days = Math.round(Number(input.inDays));
    if (!Number.isFinite(days) || days < 1 || days > 365) {
      throw new AuthorizationError("VALIDATION_ERROR", "Choose 1 to 365 days.", 400);
    }
    due = istDateString(now, days);
  }
  if (due <= istDateString(now)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Pick a future date.", 400);
  }
  const note = input.note?.trim().slice(0, 300) || null;
  const row = await db.followUp.upsert({
    where: { appointmentId: appt.id },
    create: {
      appointmentId: appt.id,
      doctorProfileId: doctor.id,
      patientUserId: appt.patientUserId,
      familyMemberId: appt.familyMemberId,
      dueDate: dateOnly(due),
      note,
    },
    update: { dueDate: dateOnly(due), note, status: "OPEN", remindedAt: null },
  });
  const doctorName = doctor.displayName?.trim() || doctor.user.name;
  await notifyUser(db, {
    userId: appt.patientUserId,
    kind: "follow_up",
    title: `Follow-up advised by ${doctorName}`,
    body: `Book your revisit for around ${fmtDay(due)}.${note ? ` ${note}` : ""}`,
    href: `/book/${doctor.slug}`,
  });
  const [dto] = await hydrate(db, [row.id], now);
  return dto!;
}

async function hydrate(db: PrismaClient, ids: string[], now: Date): Promise<FollowUpDto[]> {
  const rows = await db.followUp.findMany({
    where: { id: { in: ids } },
    orderBy: { dueDate: "asc" },
    include: {
      patient: { select: { name: true } },
      doctor: {
        select: {
          slug: true,
          displayName: true,
          user: { select: { name: true } },
          specialities: { take: 1, select: { speciality: { select: { name: true } } } },
        },
      },
    },
  });
  const familyIds = rows.map((r) => r.familyMemberId).filter(Boolean) as string[];
  const family = familyIds.length
    ? await db.patientFamilyMember.findMany({
        where: { id: { in: familyIds } },
        select: { id: true, fullName: true },
      })
    : [];
  const today = istDateString(now);
  return rows.map((r) => {
    const due = r.dueDate.toISOString().slice(0, 10);
    return {
      id: r.id,
      dueDate: due,
      note: r.note,
      status: r.status,
      appointmentId: r.appointmentId,
      doctor: {
        slug: r.doctor.slug,
        name: r.doctor.displayName?.trim() || r.doctor.user.name,
        speciality: r.doctor.specialities[0]?.speciality.name ?? null,
      },
      patientName:
        family.find((f) => f.id === r.familyMemberId)?.fullName ?? r.patient.name,
      overdue: r.status === "OPEN" && due < today,
    };
  });
}

export async function listPatientFollowUps(
  db: PrismaClient,
  patientUserId: string,
  now = new Date(),
): Promise<FollowUpDto[]> {
  const rows = await db.followUp.findMany({
    where: { patientUserId, status: "OPEN" },
    select: { id: true },
    orderBy: { dueDate: "asc" },
    take: 20,
  });
  return hydrate(db, rows.map((r) => r.id), now);
}

/** Follow-ups a doctor set, keyed by appointment (for the queue). */
export async function listDoctorFollowUps(
  db: PrismaClient,
  doctorUserId: string,
  options: { appointmentIds?: string[]; status?: "OPEN" | "BOOKED" | "DISMISSED" } = {},
  now = new Date(),
): Promise<FollowUpDto[]> {
  const doctor = await doctorForUser(db, doctorUserId);
  const rows = await db.followUp.findMany({
    where: {
      doctorProfileId: doctor.id,
      ...(options.appointmentIds ? { appointmentId: { in: options.appointmentIds } } : {}),
      ...(options.status ? { status: options.status } : {}),
    },
    select: { id: true },
    orderBy: { dueDate: "asc" },
    take: 200,
  });
  return hydrate(db, rows.map((r) => r.id), now);
}

export async function dismissFollowUp(
  db: PrismaClient,
  userId: string,
  id: string,
): Promise<{ ok: true }> {
  const row = await db.followUp.findFirst({
    where: { id, OR: [{ patientUserId: userId }, { doctor: { userId } }] },
    select: { id: true },
  });
  if (!row) throw new AuthorizationError("NOT_FOUND", "Follow-up not found.", 404);
  await db.followUp.update({ where: { id }, data: { status: "DISMISSED" } });
  return { ok: true };
}

/** A new confirmed booking with the same doctor closes the patient's open follow-ups. */
export async function closeFollowUpsForBooking(
  db: PrismaClient,
  appointment: { id: string; patientUserId: string; doctorProfileId: string },
): Promise<number> {
  const res = await db.followUp
    .updateMany({
      where: {
        patientUserId: appointment.patientUserId,
        doctorProfileId: appointment.doctorProfileId,
        status: "OPEN",
        appointmentId: { not: appointment.id },
      },
      data: { status: "BOOKED", bookedAppointmentId: appointment.id },
    })
    .catch(() => ({ count: 0 }));
  return res.count;
}

/** Remind patients two days before (or on) a follow-up date. Run from the sweep. */
export async function sendDueFollowUpReminders(
  db: PrismaClient,
  now = new Date(),
): Promise<{ reminded: number }> {
  const horizon = dateOnly(istDateString(now, 2));
  const rows = await db.followUp.findMany({
    where: { status: "OPEN", remindedAt: null, dueDate: { lte: horizon } },
    select: { id: true },
    take: 200,
  });
  if (rows.length === 0) return { reminded: 0 };
  const items = await hydrate(db, rows.map((r) => r.id), now);
  let reminded = 0;
  for (const f of items) {
    const row = await db.followUp.findUnique({ where: { id: f.id }, select: { patientUserId: true } });
    if (!row) continue;
    await notifyUser(
      db,
      {
        userId: row.patientUserId,
        kind: "follow_up",
        title: `Time for your follow-up with ${f.doctor.name}`,
        body: `${f.doctor.name} asked to see ${f.patientName} around ${fmtDay(f.dueDate)}. Book a slot that suits you.`,
        href: `/book/${f.doctor.slug}`,
      },
      { now },
    );
    await db.followUp.update({ where: { id: f.id }, data: { remindedAt: now } });
    reminded += 1;
  }
  return { reminded };
}
