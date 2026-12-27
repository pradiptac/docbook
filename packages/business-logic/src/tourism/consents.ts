import type { Prisma, PrismaClient } from "@docbook/database";
import { LOCALES } from "@docbook/i18n";
import { AuthorizationError } from "../authz/permissions";
import {
  denyTourismAction,
  lockOpenTourismCase,
  requireTourismAccess,
} from "./access";
import { getTourismConfig } from "./config";
import { recordTourismEvent } from "./events";
import { tourismInvalid } from "./input";
import { TOURISM_TERMINAL_STATUSES } from "./lifecycle";

export const TOURISM_CONSENT_PURPOSES = [
  "treatment_options",
  "treatment_planning",
  "follow_up",
] as const;
export type TourismConsentPurpose = (typeof TOURISM_CONSENT_PURPOSES)[number];

/** Longest a patient can share for in one go. */
export const TOURISM_CONSENT_MAX_DAYS = 180;
export const TOURISM_CONSENT_MAX_RECORDS = 50;

export type TourismConsentInput = {
  /** Exactly one of the two. */
  recipientDoctorProfileId?: string | null;
  recipientClinicId?: string | null;
  purpose: TourismConsentPurpose;
  /** Each record by id; there is no "all records". */
  recordIds: string[];
  expiresAt: Date;
  /** Which consent text the patient agreed to, and in which language. */
  textVersion: string;
  textLanguage: string;
};

export type TourismConsentDto = {
  id: string;
  recipient: { kind: "doctor" | "clinic"; id: string; name: string };
  purpose: string;
  recordIds: string[];
  textVersion: string;
  textLanguage: string;
  grantedAt: string;
  expiresAt: string;
  revokedAt: string | null;
};

export const TOURISM_CONSENT_INCLUDE = {
  records: { select: { healthRecordId: true } },
  recipientDoctor: {
    select: { displayName: true, user: { select: { name: true } } },
  },
  recipientClinic: { select: { name: true } },
} satisfies Prisma.TourismConsentGrantInclude;

export function toTourismConsentDto(
  row: Prisma.TourismConsentGrantGetPayload<{
    include: typeof TOURISM_CONSENT_INCLUDE;
  }>,
): TourismConsentDto {
  return {
    id: row.id,
    recipient: row.recipientClinicId
      ? {
          kind: "clinic",
          id: row.recipientClinicId,
          name: row.recipientClinic?.name ?? "",
        }
      : {
          kind: "doctor",
          id: row.recipientDoctorProfileId ?? "",
          name:
            row.recipientDoctor?.displayName ??
            row.recipientDoctor?.user.name ??
            "",
        },
    purpose: row.purpose,
    recordIds: row.records.map((r) => r.healthRecordId),
    textVersion: row.textVersion,
    textLanguage: row.textLanguage,
    grantedAt: row.grantedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    revokedAt: row.revokedAt?.toISOString() ?? null,
  };
}

/** Only the patient can share, and only their own records, one by one. */
export async function grantTourismConsent(
  db: PrismaClient,
  patientUserId: string,
  caseId: string,
  input: TourismConsentInput,
  now = new Date(),
): Promise<TourismConsentDto> {
  const { access } = await requireTourismAccess(db, patientUserId, caseId);
  if (!access.managesSharing) denyTourismAction();

  const doctorId = input.recipientDoctorProfileId || null;
  const clinicId = input.recipientClinicId || null;
  if (Boolean(doctorId) === Boolean(clinicId)) {
    tourismInvalid("Choose one doctor or one clinic.");
  }
  if (!TOURISM_CONSENT_PURPOSES.includes(input.purpose)) {
    tourismInvalid("Choose what the records are for.");
  }
  if (!/^[a-z0-9][a-z0-9._-]{0,39}$/i.test(input.textVersion ?? "")) {
    tourismInvalid("The consent text version is missing.");
  }
  if (!(LOCALES as readonly string[]).includes(input.textLanguage)) {
    tourismInvalid("The consent text language is missing.");
  }
  const until =
    input.expiresAt instanceof Date ? input.expiresAt.getTime() : NaN;
  const latest = now.getTime() + TOURISM_CONSENT_MAX_DAYS * 86_400_000;
  if (!(until > now.getTime() && until <= latest)) {
    tourismInvalid(
      `Choose an end date within ${TOURISM_CONSENT_MAX_DAYS} days.`,
    );
  }
  const recordIds = Array.isArray(input.recordIds)
    ? [...new Set(input.recordIds)]
    : [];
  if (!recordIds.length || recordIds.length > TOURISM_CONSENT_MAX_RECORDS) {
    tourismInvalid(`Choose 1 to ${TOURISM_CONSENT_MAX_RECORDS} records.`);
  }

  const row = await db.$transaction(async (tx) => {
    await lockOpenTourismCase(tx, caseId);
    const recipient = doctorId
      ? await tx.doctorProfile.findFirst({
          where: { id: doctorId, verificationStatus: "APPROVED" },
          select: { id: true },
        })
      : await tx.clinic.findFirst({
          where: { id: clinicId!, verificationStatus: "APPROVED" },
          select: { id: true },
        });
    if (!recipient) tourismInvalid("Choose a verified doctor or clinic.");
    const own = await tx.healthRecord.count({
      where: { id: { in: recordIds }, ownerUserId: patientUserId },
    });
    if (own !== recordIds.length) {
      tourismInvalid("Choose records from your own health record.");
    }
    const grant = await tx.tourismConsentGrant.create({
      data: {
        caseId,
        patientUserId,
        recipientDoctorProfileId: doctorId,
        recipientClinicId: clinicId,
        purpose: input.purpose,
        textVersion: input.textVersion,
        textLanguage: input.textLanguage,
        grantedAt: now,
        expiresAt: input.expiresAt,
        records: {
          create: recordIds.map((healthRecordId) => ({ healthRecordId })),
        },
      },
      include: TOURISM_CONSENT_INCLUDE,
    });
    await recordTourismEvent(tx, {
      caseId,
      actorUserId: patientUserId,
      type: "consent_granted",
      data: { grantId: grant.id },
      visibility: "PATIENT",
    });
    return grant;
  });
  return toTourismConsentDto(row);
}

/**
 * Stop sharing, at once. Never checks the switch: a patient can always
 * withdraw, on a closed case and while medical tourism is off.
 */
export async function revokeTourismConsent(
  db: PrismaClient,
  patientUserId: string,
  grantId: string,
  now = new Date(),
): Promise<{ ok: true }> {
  const grant = await db.tourismConsentGrant.findFirst({
    where: { id: grantId, patientUserId },
    select: { caseId: true },
  });
  if (!grant) {
    throw new AuthorizationError("NOT_FOUND", "Consent not found.", 404);
  }
  await db.$transaction((tx) =>
    revokeGrantInTx(
      tx,
      { id: grantId, caseId: grant.caseId },
      patientUserId,
      now,
    ),
  );
  return { ok: true };
}

/** Shared with erasure. Already revoked: nothing changes, nothing is logged. */
export async function revokeGrantInTx(
  tx: Prisma.TransactionClient,
  grant: { id: string; caseId: string },
  actorUserId: string,
  now: Date,
): Promise<void> {
  const { count } = await tx.tourismConsentGrant.updateMany({
    where: { id: grant.id, revokedAt: null },
    data: { revokedAt: now, revokedByUserId: actorUserId },
  });
  if (count === 0) return;
  await recordTourismEvent(tx, {
    caseId: grant.caseId,
    actorUserId,
    type: "consent_revoked",
    data: { grantId: grant.id },
    visibility: "PATIENT",
  });
}

/** What was shared on a case: for the patient and staff, not for members. */
export async function listTourismConsents(
  db: PrismaClient,
  viewerUserId: string,
  caseId: string,
): Promise<TourismConsentDto[]> {
  const { access } = await requireTourismAccess(db, viewerUserId, caseId);
  if (!access.actor) denyTourismAction();
  const rows = await db.tourismConsentGrant.findMany({
    where: { caseId },
    include: TOURISM_CONSENT_INCLUDE,
    orderBy: { grantedAt: "desc" },
  });
  return rows.map(toTourismConsentDto);
}

/**
 * Does a live consent let this viewer open this record? Every condition is
 * read now, so a withdrawal, an expiry or a changed association counts at once.
 * A clinic's consent reaches its verified doctors with an active association,
 * not its owner or staff.
 *
 * T0: not used by readHealthRecordFile yet.
 */
export async function tourismGrantAllowsRecord(
  db: PrismaClient,
  viewerUserId: string,
  recordId: string,
  now = new Date(),
): Promise<boolean> {
  if (!(await getTourismConfig(db)).enabled) return false;
  const record = await db.healthRecord.findUnique({
    where: { id: recordId },
    select: { ownerUserId: true },
  });
  if (!record) return false;
  const viewer = {
    userId: viewerUserId,
    verificationStatus: "APPROVED" as const,
  };
  const hit = await db.tourismConsentGrant.findFirst({
    where: {
      patientUserId: record.ownerUserId,
      revokedAt: null,
      expiresAt: { gt: now },
      records: { some: { healthRecordId: recordId } },
      case: {
        patientUserId: record.ownerUserId,
        status: { notIn: [...TOURISM_TERMINAL_STATUSES] },
      },
      OR: [
        { recipientDoctor: viewer },
        {
          recipientClinic: {
            verificationStatus: "APPROVED",
            associations: { some: { status: "ACTIVE", doctor: viewer } },
          },
        },
      ],
    },
    select: { id: true },
  });
  return hit != null;
}
