import type { Prisma, PrismaClient } from "@docbook/database";
import type {
  CreateReviewInput,
  CreateReviewTargetInput,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";

const doctorReviewInclude = {
  patient: { select: { id: true, name: true } },
  doctor: { select: { id: true, slug: true, displayName: true } },
} as const;

const clinicReviewInclude = {
  patient: { select: { id: true, name: true } },
  clinic: { select: { id: true, slug: true, name: true } },
} as const;

type DbClient = PrismaClient | Prisma.TransactionClient;

/** Recompute denormalized averageRating / reviewCount from visible reviews. */
export async function refreshDoctorRatingAggregate(
  db: DbClient,
  doctorProfileId: string,
) {
  const agg = await db.doctorReview.aggregate({
    where: { doctorProfileId, hidden: false },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const count = agg._count._all;
  await db.doctorProfile.update({
    where: { id: doctorProfileId },
    data: {
      averageRating: count > 0 ? (agg._avg.rating ?? null) : null,
      reviewCount: count,
    },
  });
}

export async function refreshClinicRatingAggregate(
  db: DbClient,
  clinicId: string,
) {
  const agg = await db.clinicReview.aggregate({
    where: { clinicId, hidden: false },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const count = agg._count._all;
  await db.clinic.update({
    where: { id: clinicId },
    data: {
      averageRating: count > 0 ? (agg._avg.rating ?? null) : null,
      reviewCount: count,
    },
  });
}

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
      include: doctorReviewInclude,
    });
    await refreshDoctorRatingAggregate(tx, appointment.doctorProfileId);
    await tx.auditLog.create({
      data: {
        actorId: patientUserId,
        action: "review.created",
        entityType: "doctor_review",
        entityId: row.id,
        metadata: {
          rating: input.rating,
          doctorProfileId: appointment.doctorProfileId,
        },
      },
    });
    return row;
  }).then(async (row) => {
    const { emitPartnerEvent } = await import("../webhooks/service");
    await emitPartnerEvent(db, {
      event: "review.created",
      doctorProfileId: appointment.doctorProfileId,
      clinicId: null,
      data: {
        kind: "doctor",
        reviewId: row.id,
        appointmentId: appointment.id,
        doctorProfileId: appointment.doctorProfileId,
        rating: input.rating,
      },
    }).catch(() => undefined);
    return row;
  });
}

export async function createClinicReview(
  db: PrismaClient,
  patientUserId: string,
  input: CreateReviewInput,
) {
  const appointment = await db.appointment.findUnique({
    where: { id: input.appointmentId },
    include: {
      clinicReview: true,
      clinicBranch: { select: { clinicId: true } },
      association: { select: { clinicId: true } },
    },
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
  const clinicId =
    appointment.clinicBranch?.clinicId ??
    appointment.association?.clinicId ??
    null;
  if (!clinicId) {
    throw new AuthorizationError(
      "NOT_CLINIC_VISIT",
      "This visit was not at a clinic branch.",
      400,
    );
  }
  if (appointment.clinicReview) {
    throw new AuthorizationError(
      "REVIEW_EXISTS",
      "This clinic visit was already reviewed.",
      409,
    );
  }

  return db.$transaction(async (tx) => {
    const row = await tx.clinicReview.create({
      data: {
        clinicId,
        patientUserId,
        appointmentId: appointment.id,
        rating: input.rating,
        comment: input.comment,
      },
      include: clinicReviewInclude,
    });
    await refreshClinicRatingAggregate(tx, clinicId);
    await tx.auditLog.create({
      data: {
        actorId: patientUserId,
        action: "clinic_review.created",
        entityType: "clinic_review",
        entityId: row.id,
        metadata: { rating: input.rating, clinicId },
      },
    });
    return row;
  }).then(async (row) => {
    const { emitPartnerEvent } = await import("../webhooks/service");
    await emitPartnerEvent(db, {
      event: "review.created",
      doctorProfileId: null,
      clinicId,
      data: {
        kind: "clinic",
        reviewId: row.id,
        appointmentId: appointment.id,
        clinicId,
        rating: input.rating,
      },
    }).catch(() => undefined);
    return row;
  });
}

export async function createReviewForTarget(
  db: PrismaClient,
  patientUserId: string,
  input: CreateReviewTargetInput,
) {
  if (input.target === "clinic") {
    return {
      kind: "clinic" as const,
      row: await createClinicReview(db, patientUserId, input),
    };
  }
  return {
    kind: "doctor" as const,
    row: await createDoctorReview(db, patientUserId, input),
  };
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
    include: doctorReviewInclude,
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

export async function listClinicReviews(db: PrismaClient, clinicSlug: string) {
  const clinic = await db.clinic.findUnique({
    where: { slug: clinicSlug },
    select: { id: true },
  });
  if (!clinic) {
    throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  }
  const publicWhere = { clinicId: clinic.id, hidden: false };
  const rows = await db.clinicReview.findMany({
    where: publicWhere,
    include: clinicReviewInclude,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const agg = await db.clinicReview.aggregate({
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
  const where = opts.flaggedOnly ? { flagged: true } : undefined;
  const [doctorRows, clinicRows] = await Promise.all([
    db.doctorReview.findMany({
      where,
      include: doctorReviewInclude,
      orderBy: [{ flagged: "desc" }, { createdAt: "desc" }],
      take: 1000,
    }),
    db.clinicReview.findMany({
      where,
      include: clinicReviewInclude,
      orderBy: [{ flagged: "desc" }, { createdAt: "desc" }],
      take: 1000,
    }),
  ]);
  return [
    ...doctorRows.map((r) => ({ kind: "doctor" as const, row: r })),
    ...clinicRows.map((r) => ({ kind: "clinic" as const, row: r })),
  ].sort(
    (a, b) =>
      Number(b.row.flagged) - Number(a.row.flagged) ||
      b.row.createdAt.getTime() - a.row.createdAt.getTime(),
  );
}

export async function moderateReview(
  db: PrismaClient,
  actorId: string,
  reviewId: string,
  input: {
    hidden?: boolean;
    flagged?: boolean;
    moderationNote?: string;
    kind?: "doctor" | "clinic";
  },
) {
  const kind = input.kind ?? "doctor";
  if (kind === "clinic") {
    const existing = await db.clinicReview.findUnique({
      where: { id: reviewId },
    });
    if (!existing) {
      throw new AuthorizationError("NOT_FOUND", "Review not found.", 404);
    }
    const row = await db.$transaction(async (tx) => {
      const updated = await tx.clinicReview.update({
        where: { id: reviewId },
        data: {
          hidden: input.hidden ?? existing.hidden,
          flagged: input.flagged ?? existing.flagged,
          moderationNote: input.moderationNote ?? existing.moderationNote,
          moderatedAt: new Date(),
          moderatedById: actorId,
        },
        include: clinicReviewInclude,
      });
      await refreshClinicRatingAggregate(tx, existing.clinicId);
      await tx.auditLog.create({
        data: {
          actorId,
          action: "clinic_review.moderated",
          entityType: "clinic_review",
          entityId: reviewId,
          metadata: { hidden: updated.hidden, flagged: updated.flagged },
        },
      });
      return updated;
    });
    return { kind: "clinic" as const, row };
  }

  const existing = await db.doctorReview.findUnique({
    where: { id: reviewId },
  });
  if (!existing) {
    throw new AuthorizationError("NOT_FOUND", "Review not found.", 404);
  }
  const row = await db.$transaction(async (tx) => {
    const updated = await tx.doctorReview.update({
      where: { id: reviewId },
      data: {
        hidden: input.hidden ?? existing.hidden,
        flagged: input.flagged ?? existing.flagged,
        moderationNote: input.moderationNote ?? existing.moderationNote,
        moderatedAt: new Date(),
        moderatedById: actorId,
      },
      include: doctorReviewInclude,
    });
    await refreshDoctorRatingAggregate(tx, existing.doctorProfileId);
    await tx.auditLog.create({
      data: {
        actorId,
        action: "review.moderated",
        entityType: "doctor_review",
        entityId: reviewId,
        metadata: { hidden: updated.hidden, flagged: updated.flagged },
      },
    });
    return updated;
  });
  return { kind: "doctor" as const, row };
}

/** Authenticated patient reports a public review → flags for Super Admin. */
export async function reportReview(
  db: PrismaClient,
  actorId: string,
  reviewId: string,
  kind: "doctor" | "clinic",
  reason?: string,
) {
  if (kind === "clinic") {
    const existing = await db.clinicReview.findUnique({
      where: { id: reviewId },
    });
    if (!existing || existing.hidden) {
      throw new AuthorizationError("NOT_FOUND", "Review not found.", 404);
    }
    const row = await db.clinicReview.update({
      where: { id: reviewId },
      data: { flagged: true },
      include: clinicReviewInclude,
    });
    await db.auditLog.create({
      data: {
        actorId,
        action: "clinic_review.reported",
        entityType: "clinic_review",
        entityId: reviewId,
        metadata: { reason: reason ?? null },
      },
    });
    return { kind: "clinic" as const, row };
  }

  const existing = await db.doctorReview.findUnique({
    where: { id: reviewId },
  });
  if (!existing || existing.hidden) {
    throw new AuthorizationError("NOT_FOUND", "Review not found.", 404);
  }
  const row = await db.doctorReview.update({
    where: { id: reviewId },
    data: { flagged: true },
    include: doctorReviewInclude,
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "review.reported",
      entityType: "doctor_review",
      entityId: reviewId,
      metadata: { reason: reason ?? null },
    },
  });
  return { kind: "doctor" as const, row };
}

export async function listReviewableAppointments(
  db: PrismaClient,
  patientUserId: string,
) {
  return db.appointment.findMany({
    where: {
      patientUserId,
      status: "COMPLETED",
      OR: [{ review: null }, { clinicReview: null, clinicBranchId: { not: null } }],
    },
    include: {
      doctor: { select: { id: true, slug: true, displayName: true } },
      clinicBranch: {
        select: {
          id: true,
          name: true,
          clinic: { select: { id: true, slug: true, name: true } },
        },
      },
      review: { select: { id: true } },
      clinicReview: { select: { id: true } },
    },
    orderBy: { startsAt: "desc" },
    take: 30,
  });
}

export function toReviewDto(
  row: Awaited<ReturnType<typeof createDoctorReview>>,
) {
  return {
    kind: "doctor" as const,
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

export function toClinicReviewDto(
  row: Awaited<ReturnType<typeof createClinicReview>>,
) {
  return {
    kind: "clinic" as const,
    id: row.id,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.createdAt.toISOString(),
    patient: { name: row.patient.name },
    clinic: row.clinic,
    appointmentId: row.appointmentId,
    hidden: row.hidden,
    flagged: row.flagged,
  };
}
