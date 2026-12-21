import type { Prisma, PrismaClient } from "@docbook/database";
import type { CreateConsentInput, LinkCareContextInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { getAbdmProvider } from "./provider";
import { formatIstDate } from "../utils/date-format";

async function requireVerifiedAbha(db: PrismaClient, userId: string) {
  const profile = await db.patientProfile.findUnique({ where: { userId } });
  if (!profile) {
    throw new AuthorizationError(
      "PATIENT_PROFILE_MISSING",
      "Patient profile is required.",
      404,
    );
  }
  if (!profile.abhaVerified || (!profile.abhaNumber && !profile.abhaAddress)) {
    throw new AuthorizationError(
      "ABHA_NOT_LINKED",
      "Link and verify ABHA before care-context or consent actions.",
      409,
    );
  }
  return profile;
}

export async function listCareContexts(db: PrismaClient, patientUserId: string) {
  return db.abdmCareContext.findMany({
    where: { patientUserId },
    include: {
      doctor: { select: { slug: true, displayName: true } },
      clinic: { select: { slug: true, name: true } },
      appointment: { select: { id: true, startsAt: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function listLinkableAppointments(
  db: PrismaClient,
  patientUserId: string,
) {
  await requireVerifiedAbha(db, patientUserId);
  return db.appointment.findMany({
    where: {
      patientUserId,
      status: "COMPLETED",
      abdmCareContext: null,
    },
    include: {
      doctor: { select: { slug: true, displayName: true } },
      clinicBranch: {
        select: { clinic: { select: { id: true, name: true, slug: true } } },
      },
      prescription: { select: { id: true } },
    },
    orderBy: { startsAt: "desc" },
    take: 20,
  });
}

export async function linkCareContext(
  db: PrismaClient,
  patientUserId: string,
  input: LinkCareContextInput,
) {
  await requireVerifiedAbha(db, patientUserId);

  const appointment = await db.appointment.findUnique({
    where: { id: input.appointmentId },
    include: {
      abdmCareContext: true,
      doctor: { select: { displayName: true, slug: true } },
      clinicBranch: { select: { clinicId: true } },
      association: { select: { clinicId: true } },
      prescription: { select: { id: true } },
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
      "Only completed visits can be linked as care contexts.",
      409,
    );
  }
  if (appointment.abdmCareContext) {
    throw new AuthorizationError(
      "CARE_CONTEXT_EXISTS",
      "This visit already has a care context.",
      409,
    );
  }

  const clinicId =
    appointment.clinicBranch?.clinicId ??
    appointment.association?.clinicId ??
    null;
  const doctorName =
    appointment.doctor.displayName ?? appointment.doctor.slug;
  const display = `Visit with ${doctorName} · ${formatIstDate(appointment.startsAt)}`;
  const hiTypes = appointment.prescription
    ? ["Prescription", "OPConsultation"]
    : ["OPConsultation"];

  const provider = getAbdmProvider();
  const result = await provider.linkCareContext({
    appointmentId: appointment.id,
    patientUserId,
    display,
    hiTypes,
  });

  const status =
    result.status === "LINKED"
      ? "LINKED"
      : result.status === "FAILED"
        ? "FAILED"
        : "PENDING";

  const row = await db.$transaction(async (tx) => {
    const created = await tx.abdmCareContext.create({
      data: {
        appointmentId: appointment.id,
        patientUserId,
        doctorProfileId: appointment.doctorProfileId,
        clinicId,
        referenceNumber: result.referenceNumber,
        display,
        status,
        linkedAt: status === "LINKED" ? new Date() : null,
        externalRef: result.externalRef ?? null,
        error: result.error ?? null,
      },
      include: {
        doctor: { select: { slug: true, displayName: true } },
        clinic: { select: { slug: true, name: true } },
        appointment: { select: { id: true, startsAt: true, status: true } },
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: patientUserId,
        action: "abdm.care_context_linked",
        entityType: "abdm_care_context",
        entityId: created.id,
        metadata: {
          provider: result.provider,
          status,
          referenceNumber: result.referenceNumber,
          appointmentId: appointment.id,
        },
      },
    });
    return created;
  });

  return row;
}

export async function listConsents(db: PrismaClient, patientUserId: string) {
  return db.abdmConsent.findMany({
    where: { patientUserId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function createConsent(
  db: PrismaClient,
  patientUserId: string,
  input: CreateConsentInput,
) {
  await requireVerifiedAbha(db, patientUserId);
  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
  const row = await db.$transaction(async (tx) => {
    const created = await tx.abdmConsent.create({
      data: {
        patientUserId,
        purpose: input.purpose,
        scope: input.scope as Prisma.InputJsonValue,
        requesterName: input.requesterName ?? "Docbook patient",
        requesterType: input.requesterType ?? "PATIENT",
        status: "GRANTED",
        grantedAt: new Date(),
        expiresAt,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: patientUserId,
        action: "abdm.consent_granted",
        entityType: "abdm_consent",
        entityId: created.id,
        metadata: { purpose: input.purpose, scope: input.scope },
      },
    });
    return created;
  });
  return row;
}

export async function revokeConsent(
  db: PrismaClient,
  patientUserId: string,
  consentId: string,
) {
  const existing = await db.abdmConsent.findUnique({
    where: { id: consentId },
  });
  if (!existing || existing.patientUserId !== patientUserId) {
    throw new AuthorizationError("NOT_FOUND", "Consent not found.", 404);
  }
  if (existing.status === "REVOKED") {
    return existing;
  }
  const row = await db.$transaction(async (tx) => {
    const updated = await tx.abdmConsent.update({
      where: { id: consentId },
      data: { status: "REVOKED", revokedAt: new Date() },
    });
    await tx.auditLog.create({
      data: {
        actorId: patientUserId,
        action: "abdm.consent_revoked",
        entityType: "abdm_consent",
        entityId: consentId,
      },
    });
    return updated;
  });
  return row;
}

export function toCareContextDto(
  row: Awaited<ReturnType<typeof listCareContexts>>[number],
) {
  return {
    id: row.id,
    referenceNumber: row.referenceNumber,
    display: row.display,
    status: row.status,
    linkedAt: row.linkedAt?.toISOString() ?? null,
    externalRef: row.externalRef,
    error: row.error,
    createdAt: row.createdAt.toISOString(),
    doctor: row.doctor,
    clinic: row.clinic,
    appointment: {
      id: row.appointment.id,
      startsAt: row.appointment.startsAt.toISOString(),
      status: row.appointment.status,
    },
  };
}

export function toConsentDto(row: Awaited<ReturnType<typeof listConsents>>[number]) {
  return {
    id: row.id,
    purpose: row.purpose,
    status: row.status,
    scope: row.scope,
    requesterName: row.requesterName,
    requesterType: row.requesterType,
    grantedAt: row.grantedAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    revokedAt: row.revokedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
