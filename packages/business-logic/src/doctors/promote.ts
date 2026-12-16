import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";

export async function setDoctorPromotion(
  db: PrismaClient,
  actorId: string,
  doctorProfileId: string,
  input: {
    isFeatured: boolean;
    promoteRank?: number;
    promotedUntil?: string | null;
  },
) {
  const doctor = await db.doctorProfile.findUnique({
    where: { id: doctorProfileId },
  });
  if (!doctor) {
    throw new AuthorizationError("NOT_FOUND", "Doctor not found.", 404);
  }

  const updated = await db.doctorProfile.update({
    where: { id: doctorProfileId },
    data: {
      isFeatured: input.isFeatured,
      promoteRank: input.promoteRank ?? 0,
      promotedUntil: input.promotedUntil
        ? new Date(input.promotedUntil)
        : input.isFeatured
          ? new Date(Date.now() + 30 * 86400_000)
          : null,
    },
  });

  await db.auditLog.create({
    data: {
      actorId,
      action: "doctor.promotion_updated",
      entityType: "doctor_profile",
      entityId: doctorProfileId,
      metadata: {
        isFeatured: updated.isFeatured,
        promoteRank: updated.promoteRank,
        promotedUntil: updated.promotedUntil?.toISOString() ?? null,
      },
    },
  });

  return {
    id: updated.id,
    slug: updated.slug,
    isFeatured: updated.isFeatured,
    promoteRank: updated.promoteRank,
    promotedUntil: updated.promotedUntil?.toISOString() ?? null,
  };
}

export async function setDoctorFeePolicy(
  db: PrismaClient,
  doctorUserId: string,
  input: {
    noShowDepositPaise?: number | null;
    cancellationFeePaise?: number | null;
  },
) {
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
  });
  if (!doctor) {
    throw new AuthorizationError("NOT_FOUND", "Doctor profile not found.", 404);
  }
  const updated = await db.doctorProfile.update({
    where: { id: doctor.id },
    data: {
      ...(input.noShowDepositPaise !== undefined
        ? { noShowDepositPaise: input.noShowDepositPaise }
        : {}),
      ...(input.cancellationFeePaise !== undefined
        ? { cancellationFeePaise: input.cancellationFeePaise }
        : {}),
    },
  });
  return {
    id: updated.id,
    noShowDepositPaise: updated.noShowDepositPaise,
    cancellationFeePaise: updated.cancellationFeePaise,
  };
}
