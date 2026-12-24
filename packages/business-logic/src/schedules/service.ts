import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getOwnedClinic, requireOwnedClinic } from "../clinics/service";
import { getDoctorByUserId, weeklyHoursProblems } from "../doctors/service";
import { assertNoHoursClash } from "./clashes";

type WeeklySlot = { day: number; start: string; end: string };

function parseIsoDateOnly(date: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) {
    throw new AuthorizationError(
      "INVALID_DATE",
      "Date must be YYYY-MM-DD.",
      400,
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() + 1 !== month ||
    probe.getUTCDate() !== day
  ) {
    throw new AuthorizationError(
      "INVALID_DATE",
      "Date must be a valid calendar day.",
      400,
    );
  }
  return probe;
}

function toExceptionDto(row: {
  id: string;
  doctorProfileId: string;
  practiceLocationId: string | null;
  associationId: string | null;
  date: Date;
  isClosed: boolean;
  startMinute: number | null;
  endMinute: number | null;
  reason: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    doctorProfileId: row.doctorProfileId,
    practiceLocationId: row.practiceLocationId,
    associationId: row.associationId,
    date: row.date.toISOString().slice(0, 10),
    isClosed: row.isClosed,
    startMinute: row.startMinute,
    endMinute: row.endMinute,
    reason: row.reason,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toClinicScheduleDto(row: {
  id: string;
  associationId: string;
  weeklyAvailability: Prisma.JsonValue | null;
  timezone: string;
  slotDurationMin: number;
  bookingNoticeHours: number;
  advanceBookingDays: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    associationId: row.associationId,
    weeklyAvailability: row.weeklyAvailability,
    timezone: row.timezone,
    slotDurationMin: row.slotDurationMin,
    bookingNoticeHours: row.bookingNoticeHours,
    advanceBookingDays: row.advanceBookingDays,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function requireDoctorProfile(db: PrismaClient, userId: string) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  return doctor;
}

async function loadAssociationForSchedule(
  db: PrismaClient,
  associationId: string,
) {
  const association = await db.clinicDoctorAssociation.findUnique({
    where: { id: associationId },
    include: {
      permissions: true,
    },
  });
  if (!association) {
    throw new AuthorizationError(
      "ASSOCIATION_NOT_FOUND",
      "Association not found.",
      404,
    );
  }
  return association;
}

/**
 * Clinic owner, or the associated doctor when canManageOwnSchedule is enabled.
 */
async function assertCanManageAssociationSchedule(
  db: PrismaClient,
  actorUserId: string,
  associationId: string,
) {
  const association = await loadAssociationForSchedule(db, associationId);

  const owned = await getOwnedClinic(db, actorUserId);
  if (owned && owned.id === association.clinicId) {
    return association;
  }

  const doctor = await getDoctorByUserId(db, actorUserId);
  if (doctor && doctor.id === association.doctorProfileId) {
    const allowed = association.permissions?.canManageOwnSchedule ?? true;
    if (allowed) {
      return association;
    }
    throw new AuthorizationError(
      "FORBIDDEN",
      "You cannot manage your schedule for this association.",
      403,
    );
  }

  throw new AuthorizationError(
    "FORBIDDEN",
    "You cannot manage this association schedule.",
    403,
  );
}

export async function listScheduleExceptions(
  db: PrismaClient,
  actorUserId: string,
) {
  const doctor = await requireDoctorProfile(db, actorUserId);
  const rows = await db.scheduleException.findMany({
    where: { doctorProfileId: doctor.id },
    orderBy: { date: "asc" },
    take: 200,
  });
  return rows.map(toExceptionDto);
}

export async function upsertScheduleException(
  db: PrismaClient,
  actorUserId: string,
  input: {
    id?: string;
    date: string;
    isClosed?: boolean;
    startMinute?: number | null;
    endMinute?: number | null;
    reason?: string | null;
    practiceLocationId?: string | null;
    associationId?: string | null;
  },
) {
  const doctor = await requireDoctorProfile(db, actorUserId);
  const date = parseIsoDateOnly(input.date);
  const isClosed = input.isClosed ?? true;

  if (!isClosed) {
    if (
      input.startMinute == null ||
      input.endMinute == null ||
      input.startMinute >= input.endMinute
    ) {
      throw new AuthorizationError(
        "INVALID_EXCEPTION",
        "Open exceptions require startMinute < endMinute.",
        400,
      );
    }
  }

  if (input.practiceLocationId) {
    const location = await db.doctorPracticeLocation.findFirst({
      where: { id: input.practiceLocationId, doctorProfileId: doctor.id },
    });
    if (!location) {
      throw new AuthorizationError(
        "LOCATION_NOT_FOUND",
        "Practice location not found.",
        404,
      );
    }
  }

  if (input.associationId) {
    const association = await db.clinicDoctorAssociation.findFirst({
      where: {
        id: input.associationId,
        doctorProfileId: doctor.id,
        status: "ACTIVE",
      },
    });
    if (!association) {
      throw new AuthorizationError(
        "ASSOCIATION_NOT_FOUND",
        "Active association not found for this doctor.",
        404,
      );
    }
  }

  if (input.id) {
    const existing = await db.scheduleException.findFirst({
      where: { id: input.id, doctorProfileId: doctor.id },
    });
    if (!existing) {
      throw new AuthorizationError(
        "NOT_FOUND",
        "Schedule exception not found.",
        404,
      );
    }
    const updated = await db.scheduleException.update({
      where: { id: existing.id },
      data: {
        date,
        isClosed,
        startMinute: isClosed ? null : (input.startMinute ?? null),
        endMinute: isClosed ? null : (input.endMinute ?? null),
        reason: input.reason === undefined ? existing.reason : input.reason,
        practiceLocationId:
          input.practiceLocationId === undefined
            ? existing.practiceLocationId
            : input.practiceLocationId,
        associationId:
          input.associationId === undefined
            ? existing.associationId
            : input.associationId,
      },
    });
    return toExceptionDto(updated);
  }

  const created = await db.scheduleException.create({
    data: {
      doctorProfileId: doctor.id,
      date,
      isClosed,
      startMinute: isClosed ? null : (input.startMinute ?? null),
      endMinute: isClosed ? null : (input.endMinute ?? null),
      reason: input.reason ?? null,
      practiceLocationId: input.practiceLocationId ?? null,
      associationId: input.associationId ?? null,
    },
  });
  return toExceptionDto(created);
}

export async function deleteScheduleException(
  db: PrismaClient,
  actorUserId: string,
  exceptionId: string,
) {
  const doctor = await requireDoctorProfile(db, actorUserId);
  const existing = await db.scheduleException.findFirst({
    where: { id: exceptionId, doctorProfileId: doctor.id },
  });
  if (!existing) {
    throw new AuthorizationError(
      "NOT_FOUND",
      "Schedule exception not found.",
      404,
    );
  }
  await db.scheduleException.delete({ where: { id: existing.id } });
  return { ok: true as const, id: existing.id };
}

export async function listClinicDoctorSchedules(
  db: PrismaClient,
  actorUserId: string,
  associationId: string,
) {
  await assertCanManageAssociationSchedule(db, actorUserId, associationId);
  const rows = await db.clinicDoctorSchedule.findMany({
    where: { associationId },
    orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
  });
  return rows.map(toClinicScheduleDto);
}

export async function upsertClinicDoctorSchedule(
  db: PrismaClient,
  actorUserId: string,
  associationId: string,
  input: {
    id?: string;
    weeklyAvailability: WeeklySlot[];
    timezone?: string;
    slotDurationMin?: number;
    bookingNoticeHours?: number;
    advanceBookingDays?: number;
    isActive?: boolean;
  },
) {
  await assertCanManageAssociationSchedule(db, actorUserId, associationId);

  const problems = weeklyHoursProblems(input.weeklyAvailability);
  if (problems.length) {
    throw new AuthorizationError("INVALID_AVAILABILITY", problems[0]!, 400);
  }

  // A doctor can't be at two places at once: refuse hours that overlap their
  // own chamber or another clinic. Inactive schedules don't take bookings.
  if (input.isActive !== false) {
    const assoc = await db.clinicDoctorAssociation.findUnique({
      where: { id: associationId },
      select: { doctorProfileId: true },
    });
    if (assoc) {
      await assertNoHoursClash(db, assoc.doctorProfileId, input.weeklyAvailability, { associationId });
    }
  }

  const data = {
    weeklyAvailability: input.weeklyAvailability as Prisma.InputJsonValue,
    ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
    ...(input.slotDurationMin !== undefined
      ? { slotDurationMin: input.slotDurationMin }
      : {}),
    ...(input.bookingNoticeHours !== undefined
      ? { bookingNoticeHours: input.bookingNoticeHours }
      : {}),
    ...(input.advanceBookingDays !== undefined
      ? { advanceBookingDays: input.advanceBookingDays }
      : {}),
    ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
  };

  if (input.id) {
    const existing = await db.clinicDoctorSchedule.findFirst({
      where: { id: input.id, associationId },
    });
    if (!existing) {
      throw new AuthorizationError(
        "NOT_FOUND",
        "Clinic doctor schedule not found.",
        404,
      );
    }
    const updated = await db.clinicDoctorSchedule.update({
      where: { id: existing.id },
      data,
    });
    return toClinicScheduleDto(updated);
  }

  const existingActive = await db.clinicDoctorSchedule.findFirst({
    where: { associationId },
    orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
  });
  if (existingActive) {
    const updated = await db.clinicDoctorSchedule.update({
      where: { id: existingActive.id },
      data,
    });
    return toClinicScheduleDto(updated);
  }

  const created = await db.clinicDoctorSchedule.create({
    data: {
      associationId,
      weeklyAvailability: input.weeklyAvailability as Prisma.InputJsonValue,
      timezone: input.timezone ?? "Asia/Kolkata",
      slotDurationMin: input.slotDurationMin ?? 30,
      bookingNoticeHours: input.bookingNoticeHours ?? 2,
      advanceBookingDays: input.advanceBookingDays ?? 30,
      isActive: input.isActive ?? true,
    },
  });
  return toClinicScheduleDto(created);
}

/** Ensure clinic owner path remains available for listing all association schedules. */
export async function listAllClinicDoctorSchedules(
  db: PrismaClient,
  ownerUserId: string,
) {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const rows = await db.clinicDoctorSchedule.findMany({
    where: { association: { clinicId: clinic.id } },
    orderBy: [{ associationId: "asc" }, { isActive: "desc" }],
  });
  return rows.map(toClinicScheduleDto);
}
