import type { Prisma, PrismaClient } from "@docbook/database";
import { LOCALES } from "@docbook/i18n";
import { AuthorizationError } from "../authz/permissions";
import { isValidIsoDate } from "../appointments/time";
import { istDateString, istDayRange } from "../engagement/dates";
import {
  canBeTourismCoordinator,
  denyTourismAction,
  lockOpenTourismCase,
  requireTourismAccess,
  requireTourismStaff,
} from "./access";
import { assertTourismOn, getTourismConfig } from "./config";
import { TOURISM_CONSENT_TEXT_VERSION } from "./consent-text";
import {
  recordTourismEvent,
  TOURISM_DOCTOR_NAME,
  tourismDoctorName,
  type TourismEventData,
} from "./events";
import { tourismInvalid } from "./input";
import { isTourismCaseOpen, type TourismStatus } from "./lifecycle";
import { noticeTourismShare, sendTourismNotice } from "./notices";

export const TOURISM_CONSENT_PURPOSES = [
  "treatment_options",
  "treatment_planning",
  "follow_up",
] as const;
export type TourismConsentPurpose = (typeof TOURISM_CONSENT_PURPOSES)[number];

/** Longest a patient can share for in one go. */
export const TOURISM_CONSENT_MAX_DAYS = 180;
export const TOURISM_CONSENT_MAX_RECORDS = 50;
/** Consents still running at the same time on one case. */
export const TOURISM_CONSENT_MAX_LIVE = 10;
/** Choices on the form, in days; the first is the usual one. */
export const TOURISM_CONSENT_PRESET_DAYS = [30, 60, 90, 180] as const;

/** The end days the form offers, as YYYY-MM-DD (IST). */
export function tourismConsentPresets(now = new Date()) {
  return TOURISM_CONSENT_PRESET_DAYS.map((days) => ({
    days,
    until: istDateString(now, days),
  }));
}

/** A consent "until 27/01/2027" runs to the last moment of that day in India. */
export function tourismConsentEnd(until: string): Date {
  if (!isValidIsoDate(until)) return tourismInvalid("Choose an end date.");
  return new Date(istDayRange(until).end.getTime() - 1);
}

export type TourismConsentInput = {
  /** Exactly one of the two. */
  recipientDoctorProfileId?: string | null;
  recipientClinicId?: string | null;
  purpose: TourismConsentPurpose;
  /** Each record by id; there is no "all records". */
  recordIds: string[];
  expiresAt: Date;
  /** The consent text the patient saw: must be the current one. And its language. */
  textVersion: string;
  textLanguage: string;
};

/**
 * "on_hold": running, but nobody can open the records now, because the request
 * is closed or medical tourism is switched off.
 */
export type TourismConsentState = "active" | "on_hold" | "ended" | "stopped";

export type TourismConsentDto = {
  id: string;
  recipient: { kind: "doctor" | "clinic"; id: string; name: string };
  purpose: string;
  state: TourismConsentState;
  /** Those that still exist. */
  records: { id: string; title: string; kind: string; recordDate: string }[];
  textVersion: string;
  textLanguage: string;
  grantedAt: string;
  expiresAt: string;
  revokedAt: string | null;
};

export const TOURISM_CONSENT_INCLUDE = {
  records: {
    select: {
      healthRecord: {
        select: {
          id: true,
          ownerUserId: true,
          title: true,
          kind: true,
          recordDate: true,
        },
      },
    },
  },
  recipientDoctor: {
    select: { displayName: true, user: { select: { name: true } } },
  },
  recipientClinic: { select: { name: true } },
  case: { select: { status: true } },
} satisfies Prisma.TourismConsentGrantInclude;

function consentState(
  row: { revokedAt: Date | null; expiresAt: Date; case: { status: TourismStatus } },
  enabled: boolean,
  now: Date,
): TourismConsentState {
  if (row.revokedAt) return "stopped";
  if (row.expiresAt <= now) return "ended";
  return enabled && isTourismCaseOpen(row.case.status) ? "active" : "on_hold";
}

function recipientOf(row: {
  recipientDoctorProfileId: string | null;
  recipientClinicId: string | null;
  recipientDoctor: { displayName: string | null; user: { name: string } } | null;
  recipientClinic: { name: string } | null;
}): TourismConsentDto["recipient"] {
  return row.recipientClinicId
    ? {
        kind: "clinic",
        id: row.recipientClinicId,
        name: row.recipientClinic?.name ?? "",
      }
    : {
        kind: "doctor",
        id: row.recipientDoctorProfileId ?? "",
        name:
          row.recipientDoctor?.displayName?.trim() ||
          row.recipientDoctor?.user.name ||
          "",
      };
}

/** For the patient only: it has the titles. */
export function toTourismConsentDto(
  row: Prisma.TourismConsentGrantGetPayload<{
    include: typeof TOURISM_CONSENT_INCLUDE;
  }>,
  enabled: boolean,
  now = new Date(),
): TourismConsentDto {
  return {
    id: row.id,
    recipient: recipientOf(row),
    purpose: row.purpose,
    state: consentState(row, enabled, now),
    records: row.records
      .map((r) => r.healthRecord)
      .filter((r) => r.ownerUserId === row.patientUserId)
      .sort((a, b) => +b.recordDate - +a.recordDate)
      .map((r) => ({
        id: r.id,
        title: r.title,
        kind: r.kind,
        recordDate: r.recordDate.toISOString().slice(0, 10),
      })),
    textVersion: row.textVersion,
    textLanguage: row.textLanguage,
    grantedAt: row.grantedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    revokedAt: row.revokedAt?.toISOString() ?? null,
  };
}

/**
 * The patient's own records, not those of family members: a case is always for
 * the patient, and a doctor would read the file as theirs.
 */
async function ownRecordWhere(
  db: PrismaClient | Prisma.TransactionClient,
  patientUserId: string,
): Promise<Prisma.HealthRecordWhereInput> {
  const self = await db.patientFamilyMember.findMany({
    where: { relationship: "SELF", patientProfile: { userId: patientUserId } },
    select: { id: true },
  });
  return {
    ownerUserId: patientUserId,
    OR: [
      { familyMemberId: null },
      { familyMemberId: { in: self.map((m) => m.id) } },
    ],
  };
}

/** What the patient can pick from when sharing, newest first. */
export async function listTourismShareableRecords(
  db: PrismaClient,
  patientUserId: string,
): Promise<TourismConsentDto["records"]> {
  await assertTourismOn(db);
  const rows = await db.healthRecord.findMany({
    where: await ownRecordWhere(db, patientUserId),
    select: { id: true, title: true, kind: true, recordDate: true },
    orderBy: [{ recordDate: "desc" }, { createdAt: "desc" }],
    take: 300,
  });
  return rows.map((r) => ({
    ...r,
    recordDate: r.recordDate.toISOString().slice(0, 10),
  }));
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
  if (!input.textVersion) {
    tourismInvalid("The consent text version is missing.");
  }
  if (input.textVersion !== TOURISM_CONSENT_TEXT_VERSION) {
    throw new AuthorizationError(
      "INVALID_STATE",
      "The consent text has changed. Refresh and read it again.",
      409,
    );
  }
  if (!(LOCALES as readonly string[]).includes(input.textLanguage)) {
    tourismInvalid("The consent text language is missing.");
  }
  const until =
    input.expiresAt instanceof Date ? input.expiresAt.getTime() : NaN;
  const latest = istDayRange(
    istDateString(now, TOURISM_CONSENT_MAX_DAYS),
  ).end.getTime();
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
          where: {
            id: doctorId,
            verificationStatus: "APPROVED",
            isDemo: false,
            userId: { not: patientUserId },
          },
          select: { id: true },
        })
      : await tx.clinic.findFirst({
          where: {
            id: clinicId!,
            verificationStatus: "APPROVED",
            isDemo: false,
            isSandbox: false,
          },
          select: { id: true },
        });
    if (!recipient) tourismInvalid("Choose a verified doctor or clinic.");
    const own = await tx.healthRecord.count({
      where: {
        AND: [
          { id: { in: recordIds } },
          await ownRecordWhere(tx, patientUserId),
        ],
      },
    });
    if (own !== recordIds.length) {
      tourismInvalid("Choose records from your own health record.");
    }
    // The case row is locked, so of two requests at once the second sees the first.
    const live = await tx.tourismConsentGrant.findMany({
      where: { caseId, revokedAt: null, expiresAt: { gt: now } },
      select: {
        recipientDoctorProfileId: true,
        recipientClinicId: true,
        purpose: true,
        records: { select: { healthRecordId: true } },
      },
    });
    if (live.length >= TOURISM_CONSENT_MAX_LIVE) {
      throw new AuthorizationError(
        "LIMIT_REACHED",
        `You already share records in ${TOURISM_CONSENT_MAX_LIVE} ways on this request. Stop one before you add another.`,
        409,
      );
    }
    const same = live.some(
      (g) =>
        g.recipientDoctorProfileId === doctorId &&
        g.recipientClinicId === clinicId &&
        g.purpose === input.purpose &&
        g.records.length === recordIds.length &&
        g.records.every((r) => recordIds.includes(r.healthRecordId)),
    );
    if (same) {
      throw new AuthorizationError(
        "ALREADY_SHARED",
        "You already share these records with them. Stop that first to change the end date.",
        409,
      );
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
  await Promise.all([
    noticeTourismShare(db, { doctorId, clinicId }),
    tellSharingChanged(db, caseId),
  ]);
  return toTourismConsentDto(row, true, now);
}

/** The coordinator learns that sharing changed, not what or with whom. */
async function tellSharingChanged(
  db: PrismaClient,
  caseId: string,
): Promise<void> {
  const row = await db.tourismCase.findUnique({
    where: { id: caseId },
    select: { id: true, reference: true, coordinatorUserId: true },
  });
  if (
    row?.coordinatorUserId &&
    (await canBeTourismCoordinator(db, row.coordinatorUserId))
  ) {
    await sendTourismNotice(db, row.coordinatorUserId, "sharingForStaff", row);
  }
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
  const stopped = await db.$transaction((tx) =>
    revokeGrantInTx(
      tx,
      { id: grantId, caseId: grant.caseId },
      patientUserId,
      now,
    ),
  );
  // The coordinator's desk is closed while the switch is off.
  if (stopped && (await getTourismConfig(db)).enabled) {
    await tellSharingChanged(db, grant.caseId);
  }
  return { ok: true };
}

/** Shared with erasure. False if already revoked: nothing changes, nothing is logged. */
export async function revokeGrantInTx(
  tx: Prisma.TransactionClient,
  grant: { id: string; caseId: string },
  actorUserId: string,
  now: Date,
): Promise<boolean> {
  const { count } = await tx.tourismConsentGrant.updateMany({
    where: { id: grant.id, revokedAt: null },
    data: { revokedAt: now, revokedByUserId: actorUserId },
  });
  if (count === 0) return false;
  await recordTourismEvent(tx, {
    caseId: grant.caseId,
    actorUserId,
    type: "consent_revoked",
    data: { grantId: grant.id },
    visibility: "PATIENT",
  });
  return true;
}

export type TourismConsentWithOpenings = TourismConsentDto & {
  /** Newest first, one per doctor, record and day. */
  openings: { recordId: string; doctorName: string | null; openedAt: string }[];
};

/** What the patient shares on a case, and when it was opened. The patient only. */
export async function listTourismConsents(
  db: PrismaClient,
  patientUserId: string,
  caseId: string,
  now = new Date(),
): Promise<TourismConsentWithOpenings[]> {
  const { access } = await requireTourismAccess(db, patientUserId, caseId);
  if (!access.managesSharing) denyTourismAction();
  const [rows, events] = await Promise.all([
    db.tourismConsentGrant.findMany({
      where: { caseId },
      include: TOURISM_CONSENT_INCLUDE,
      orderBy: [{ grantedAt: "desc" }, { id: "desc" }],
      take: 100,
    }),
    db.tourismCaseEvent.findMany({
      where: { caseId, type: "record_opened" },
      select: { data: true, createdAt: true, actor: { select: TOURISM_DOCTOR_NAME } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 500,
    }),
  ]);
  const openings = events.map((e) => ({
    ...(e.data as TourismEventData["record_opened"]),
    doctorName: tourismDoctorName(e.actor),
    openedAt: e.createdAt.toISOString(),
  }));
  return rows.map((row) => ({
    ...toTourismConsentDto(row, true, now),
    openings: openings
      .filter((o) => o.grantId === row.id)
      .map(({ grantId: _, ...o }) => o),
  }));
}

/** What the patient still shares, on every case. Works while the switch is off. */
export async function listMyLiveTourismConsents(
  db: PrismaClient,
  patientUserId: string,
  now = new Date(),
): Promise<TourismConsentDto[]> {
  const rows = await db.tourismConsentGrant.findMany({
    where: { patientUserId, revokedAt: null, expiresAt: { gt: now } },
    include: TOURISM_CONSENT_INCLUDE,
    orderBy: [{ grantedAt: "desc" }, { id: "desc" }],
    take: 100,
  });
  if (!rows.length) return [];
  const { enabled } = await getTourismConfig(db);
  return rows.map((row) => toTourismConsentDto(row, enabled, now));
}

export type TourismConsentStatus = {
  id: string;
  recipientKind: "doctor" | "clinic";
  recipientName: string;
  purpose: string;
  recordCount: number;
  state: TourismConsentState;
  expiresAt: string;
};

/** For the desk: who, what for and until when. Never which records. */
export async function listTourismConsentStatus(
  db: PrismaClient,
  staffUserId: string,
  caseId: string,
  now = new Date(),
): Promise<TourismConsentStatus[]> {
  await requireTourismStaff(db, staffUserId, caseId);
  const rows = await db.tourismConsentGrant.findMany({
    where: { caseId },
    select: {
      id: true,
      purpose: true,
      revokedAt: true,
      expiresAt: true,
      recipientDoctorProfileId: true,
      recipientClinicId: true,
      recipientDoctor: TOURISM_CONSENT_INCLUDE.recipientDoctor,
      recipientClinic: TOURISM_CONSENT_INCLUDE.recipientClinic,
      case: TOURISM_CONSENT_INCLUDE.case,
      _count: { select: { records: true } },
    },
    orderBy: [{ grantedAt: "desc" }, { id: "desc" }],
    take: 100,
  });
  return rows.map((row) => {
    const { kind, name } = recipientOf(row);
    return {
      id: row.id,
      recipientKind: kind,
      recipientName: name,
      purpose: row.purpose,
      recordCount: row._count.records,
      state: consentState(row, true, now),
      expiresAt: row.expiresAt.toISOString(),
    };
  });
}
