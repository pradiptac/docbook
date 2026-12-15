import type { PrismaClient } from "@docbook/database";
import type { CreateReviewInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";

const reviewInclude = {
  patient: { select: { id: true, name: true } },
  doctor: { select: { id: true, slug: true, displayName: true } },
} as const;

export async function createDoctorReview(
  db: PrismaClient,
  patientUserId: string,
  input: CreateReviewInput,
) {
  const appointment = await db.appointment.findUnique({
    where: { id: input.appointmentId },
    include: { review: true },
  });
  if (!appointment || appointment.patientUserId !== patientUserId) {
    throw new AuthorizationError(
      "APPOINTMENT_NOT_FOUND",
      "Appointment not found.",
      404,
    );
  }
  if (appointment.status !== "COMPLETED") {
    throw new AuthorizationError(
      "INVALID_STATE",
      "You can only review completed visits.",
      409,
    );
  }
  if (appointment.review) {
    throw new AuthorizationError(
      "REVIEW_EXISTS",
      "This visit was already reviewed.",
      409,
    );
  }

  return db.$transaction(async (tx) => {
    const row = await tx.doctorReview.create({
      data: {
        doctorProfileId: appointment.doctorProfileId,
        patientUserId,
        appointmentId: appointment.id,
        rating: input.rating,
        comment: input.comment,
      },
      include: reviewInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: patientUserId,
        action: "review.created",
        entityType: "doctor_review",
        entityId: row.id,
        metadata: { rating: input.rating, doctorProfileId: appointment.doctorProfileId },
      },
    });
    return row;
  });
}

export async function listDoctorReviews(db: PrismaClient, doctorSlug: string) {
  const doctor = await db.doctorProfile.findUnique({
    where: { slug: doctorSlug },
    select: { id: true },
  });
  if (!doctor) {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor not found.", 404);
  }
  const publicWhere = { doctorProfileId: doctor.id, hidden: false };
  const rows = await db.doctorReview.findMany({
    where: publicWhere,
    include: reviewInclude,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const agg = await db.doctorReview.aggregate({
    where: publicWhere,
    _avg: { rating: true },
    _count: { _all: true },
  });
  return {
    averageRating: agg._avg.rating,
    count: agg._count._all,
    results: rows,
  };
}

export async function listAdminReviews(
  db: PrismaClient,
  opts: { flaggedOnly?: boolean } = {},
) {
  return db.doctorReview.findMany({
    where: opts.flaggedOnly ? { flagged: true } : undefined,
    include: reviewInclude,
    orderBy: [{ flagged: "desc" }, { createdAt: "desc" }],
    take: 100,
  });
}

export async function moderateReview(
  db: PrismaClient,
  actorId: string,
  reviewId: string,
  input: {
    hidden?: boolean;
    flagged?: boolean;
    moderationNote?: string;
  },
) {
  const existing = await db.doctorReview.findUnique({ where: { id: reviewId } });
  if (!existing) {
    throw new AuthorizationError("NOT_FOUND", "Review not found.", 404);
  }
  const row = await db.doctorReview.update({
    where: { id: reviewId },
    data: {
      hidden: input.hidden ?? existing.hidden,
      flagged: input.flagged ?? existing.flagged,
      moderationNote: input.moderationNote ?? existing.moderationNote,
      moderatedAt: new Date(),
      moderatedById: actorId,
    },
    include: reviewInclude,
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "review.moderated",
      entityType: "doctor_review",
      entityId: reviewId,
      metadata: {
        hidden: row.hidden,
        flagged: row.flagged,
      },
    },
  });
  return row;
}

export async function listReviewableAppointments(
  db: PrismaClient,
  patientUserId: string,
) {
  return db.appointment.findMany({
    where: {
      patientUserId,
      status: "COMPLETED",
      review: null,
    },
    include: {
      doctor: { select: { id: true, slug: true, displayName: true } },
    },
    orderBy: { startsAt: "desc" },
    take: 20,
  });
}

export function toReviewDto(
  row: Awaited<ReturnType<typeof createDoctorReview>>,
) {
  return {
    id: row.id,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.createdAt.toISOString(),
    patient: { name: row.patient.name },
    doctor: row.doctor,
    appointmentId: row.appointmentId,
    hidden: "hidden" in row ? Boolean((row as { hidden?: boolean }).hidden) : false,
    flagged: "flagged" in row ? Boolean((row as { flagged?: boolean }).flagged) : false,
  };
}
