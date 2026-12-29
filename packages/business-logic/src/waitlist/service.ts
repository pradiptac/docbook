import type { Prisma, PrismaClient } from "@docbook/database";
import type { JoinWaitlistInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { parseIsoDate } from "../appointments/time";
import { todayIstDateString } from "../appointments/queue";
import { notifyWaitlistSlotAvailable } from "../notifications/service";

function preferredDateUtc(date: string): Date {
  const { year, month, day } = parseIsoDate(date);
  return new Date(Date.UTC(year, month - 1, day));
}

export async function joinWaitlist(
  db: PrismaClient,
  patientUserId: string,
  input: JoinWaitlistInput,
) {
  const doctor = await db.doctorProfile.findUnique({
    where: { slug: input.doctorSlug },
    select: {
      id: true,
      slug: true,
      displayName: true,
      verificationStatus: true,
    },
  });
  if (!doctor) {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor not found.", 404);
  }
  if (doctor.verificationStatus !== "APPROVED") {
    throw new AuthorizationError(
      "DOCTOR_NOT_BOOKABLE",
      "This doctor is not available for waitlist.",
      404,
    );
  }

  const today = todayIstDateString();
  if (input.preferredDate < today) {
    throw new AuthorizationError(
      "PAST_DATE",
      "preferredDate cannot be in the past.",
      400,
    );
  }

  let clinicBranchId: string | null = null;
  if (input.associationId) {
    const assoc = await db.clinicDoctorAssociation.findUnique({
      where: { id: input.associationId },
      select: { clinicBranchId: true, doctorProfileId: true },
    });
    if (!assoc || assoc.doctorProfileId !== doctor.id) {
      throw new AuthorizationError(
        "ASSOCIATION_NOT_FOUND",
        "Clinic association not found.",
        404,
      );
    }
    clinicBranchId = assoc.clinicBranchId;
  }

  const preferredDate = preferredDateUtc(input.preferredDate);
  const duplicate = await db.appointmentWaitlist.findFirst({
    where: {
      patientUserId,
      doctorProfileId: doctor.id,
      preferredDate,
      practiceLocationId: input.practiceLocationId ?? null,
      associationId: input.associationId ?? null,
    },
  });
  if (duplicate) {
    throw new AuthorizationError(
      "WAITLIST_DUPLICATE",
      "You are already on the waitlist for this doctor and date.",
      409,
    );
  }

  const row = await db.appointmentWaitlist.create({
    data: {
      patientUserId,
      doctorProfileId: doctor.id,
      preferredDate,
      practiceLocationId: input.practiceLocationId,
      associationId: input.associationId,
      clinicBranchId,
      startsAtPref: input.startsAtPref ? new Date(input.startsAtPref) : null,
      endsAtPref: input.endsAtPref ? new Date(input.endsAtPref) : null,
    },
  });

  await db.auditLog.create({
    data: {
      actorId: patientUserId,
      action: "waitlist.joined",
      entityType: "appointment_waitlist",
      entityId: row.id,
      metadata: { doctorSlug: doctor.slug, preferredDate: input.preferredDate },
    },
  });

  return row;
}

export async function listMyWaitlist(db: PrismaClient, patientUserId: string, opts: { take?: number } = {}) {
  return db.appointmentWaitlist.findMany({
    where: { patientUserId },
    include: {
      doctor: { select: { id: true, slug: true, displayName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: opts.take ?? 50,
  });
}

/**
 * After a confirmed/checked-in cancel, notify waitlist subscribers for that
 * doctor + IST day who have not yet been notified.
 */
export async function leaveWaitlist(
  db: PrismaClient,
  patientUserId: string,
  waitlistId: string,
) {
  const row = await db.appointmentWaitlist.findUnique({
    where: { id: waitlistId },
  });
  if (!row || row.patientUserId !== patientUserId) {
    throw new AuthorizationError("NOT_FOUND", "Waitlist entry not found.", 404);
  }
  await db.appointmentWaitlist.delete({ where: { id: waitlistId } });
  await db.auditLog.create({
    data: {
      actorId: patientUserId,
      action: "waitlist.left",
      entityType: "appointment_waitlist",
      entityId: waitlistId,
    },
  });
}

export async function notifyWaitlistForFreedSlot(
  db: PrismaClient,
  appointment: {
    doctorProfileId: string;
    startsAt: Date;
    practiceLocationId: string | null;
    associationId: string | null;
    clinicBranchId: string | null;
    modality?: string | null;
    doctor: { slug: string; displayName: string | null };
  },
) {
  const day = preferredDateUtc(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(appointment.startsAt),
  );

  const venueFilters: Prisma.AppointmentWaitlistWhereInput[] = [
    {
      practiceLocationId: null,
      associationId: null,
      clinicBranchId: null,
    },
  ];
  if (appointment.practiceLocationId) {
    venueFilters.push({ practiceLocationId: appointment.practiceLocationId });
  }
  if (appointment.associationId) {
    venueFilters.push({ associationId: appointment.associationId });
  }
  if (appointment.clinicBranchId) {
    venueFilters.push({ clinicBranchId: appointment.clinicBranchId });
  }

  const entries = await db.appointmentWaitlist.findMany({
    where: {
      doctorProfileId: appointment.doctorProfileId,
      preferredDate: day,
      notifiedAt: null,
      OR: venueFilters,
    },
    take: 20,
    orderBy: { createdAt: "asc" },
  });

  for (const entry of entries) {
    await notifyWaitlistSlotAvailable(db, {
      patientUserId: entry.patientUserId,
      doctor: appointment.doctor,
      startsAt: appointment.startsAt,
      waitlistId: entry.id,
      practiceLocationId: appointment.practiceLocationId,
      associationId: appointment.associationId,
      modality: appointment.modality,
    });
    await db.appointmentWaitlist.update({
      where: { id: entry.id },
      data: {
        notifiedAt: new Date(),
        // Persist the freed slot so patient UI can deep-link one-tap book.
        startsAtPref: entry.startsAtPref ?? appointment.startsAt,
      },
    });
  }

  return entries.length;
}

export function toWaitlistDto(
  row: Awaited<ReturnType<typeof listMyWaitlist>>[number],
) {
  return {
    id: row.id,
    preferredDate: row.preferredDate.toISOString().slice(0, 10),
    practiceLocationId: row.practiceLocationId,
    associationId: row.associationId,
    startsAtPref: row.startsAtPref?.toISOString() ?? null,
    endsAtPref: row.endsAtPref?.toISOString() ?? null,
    notifiedAt: row.notifiedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    doctor: row.doctor,
  };
}
