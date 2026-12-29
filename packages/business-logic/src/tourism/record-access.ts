import { Prisma, type PrismaClient } from "@docbook/database";
import { getTourismConfig } from "./config";
import { recordTourismOpening } from "./events";
import { TOURISM_TERMINAL_STATUSES } from "./lifecycle";

/*
 * What a patient's travel care consent opens: the files it lists, for the
 * doctor it names or the verified doctors of the clinic it names. Nothing else
 * about the patient, and nothing for clinic owners, clinic staff, coordinators,
 * Super Admins or helpers as such.
 */

type Db = PrismaClient | Prisma.TransactionClient;

/**
 * The consent that lets this viewer open this record, or null. Every condition
 * is read now, so a withdrawal, an expiry or a changed association counts at
 * once. Of several, always the same one: the oldest.
 */
async function liveGrantFor(
  db: Db,
  viewerUserId: string,
  recordId: string,
  now: Date,
): Promise<{ id: string; caseId: string } | null> {
  const record = await db.healthRecord.findUnique({
    where: { id: recordId },
    select: { ownerUserId: true },
  });
  if (!record) return null;
  const viewer = {
    userId: viewerUserId,
    verificationStatus: "APPROVED" as const,
  };
  return db.tourismConsentGrant.findFirst({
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
    orderBy: [{ grantedAt: "asc" }, { id: "asc" }],
    select: { id: true, caseId: true },
  });
}

/** Does a live consent let this viewer open this record? */
export async function tourismGrantAllowsRecord(
  db: PrismaClient,
  viewerUserId: string,
  recordId: string,
  now = new Date(),
): Promise<boolean> {
  if (!(await getTourismConfig(db)).enabled) return false;
  return (await liveGrantFor(db, viewerUserId, recordId, now)) != null;
}

/** For readHealthRecordFile: never throws, a failed check is a no. */
export async function tourismSharesRecord(
  db: PrismaClient,
  viewerUserId: string,
  recordId: string,
): Promise<boolean> {
  try {
    return await tourismGrantAllowsRecord(db, viewerUserId, recordId);
  } catch (error) {
    console.error("[tourism] record check failed", error);
    return false;
  }
}

/**
 * The last step before the file is handed over: check again, and write the
 * opening on the patient's timeline and in the audit log. False means the file
 * must not be handed over: sharing has ended, or the opening could not be
 * written. Never throws.
 */
export async function logTourismOpening(
  db: PrismaClient,
  viewerUserId: string,
  recordId: string,
  now = new Date(),
): Promise<boolean> {
  try {
    if (!(await getTourismConfig(db)).enabled) return false;
    return await db.$transaction(async (tx) => {
      const grant = await liveGrantFor(tx, viewerUserId, recordId, now);
      if (!grant) return false;
      // Held until the opening is written, so a withdrawal is either already
      // seen here or comes after the opening on the timeline.
      const held = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "tourism_consent_grant"
        WHERE "id" = ${grant.id} AND "revokedAt" IS NULL FOR SHARE`;
      if (!held.length) return false;
      await recordTourismOpening(
        tx,
        {
          caseId: grant.caseId,
          doctorUserId: viewerUserId,
          grantId: grant.id,
          recordId,
        },
        now,
      );
      return true;
    });
  } catch (error) {
    console.error("[tourism] record opening not written", error);
    return false;
  }
}

/** Live consents this doctor can use, found by the indexed recipient columns. */
async function doctorGrantWhere(
  db: PrismaClient,
  doctorUserId: string,
  now: Date,
): Promise<Prisma.TourismConsentGrantWhereInput | null> {
  const doctor = await db.doctorProfile.findFirst({
    where: { userId: doctorUserId, verificationStatus: "APPROVED" },
    select: {
      id: true,
      associations: {
        where: {
          status: "ACTIVE",
          clinic: { verificationStatus: "APPROVED" },
        },
        select: { clinicId: true },
      },
    },
  });
  if (!doctor) return null;
  const clinicIds = [...new Set(doctor.associations.map((a) => a.clinicId))];
  return {
    revokedAt: null,
    expiresAt: { gt: now },
    records: { some: {} },
    case: { status: { notIn: [...TOURISM_TERMINAL_STATUSES] } },
    OR: [
      { recipientDoctorProfileId: doctor.id },
      ...(clinicIds.length ? [{ recipientClinicId: { in: clinicIds } }] : []),
    ],
  };
}

/** For the menu: is anything shared with this doctor right now? */
export async function hasTourismRecords(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
): Promise<boolean> {
  if (!(await getTourismConfig(db)).enabled) return false;
  const where = await doctorGrantWhere(db, doctorUserId, now);
  if (!where) return false;
  const hit = await db.tourismConsentGrant.findFirst({
    where,
    select: { id: true },
  });
  return hit != null;
}

export type TourismSharedWithMe = {
  id: string;
  patientName: string;
  purpose: string;
  expiresAt: string;
  /** Null when the patient named the doctor directly. */
  viaClinic: string | null;
  records: {
    id: string;
    title: string;
    kind: string;
    recordDate: string;
    url: string;
  }[];
};

/** The doctor's page: what patients share with them now, and nothing about the case. */
export async function listTourismRecordsForDoctor(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
  take = 100,
): Promise<TourismSharedWithMe[]> {
  if (!(await getTourismConfig(db)).enabled) return [];
  const where = await doctorGrantWhere(db, doctorUserId, now);
  if (!where) return [];
  const rows = await db.tourismConsentGrant.findMany({
    where,
    select: {
      id: true,
      patientUserId: true,
      purpose: true,
      expiresAt: true,
      patient: { select: { name: true } },
      recipientClinic: { select: { name: true } },
      case: { select: { patientUserId: true } },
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
    },
    orderBy: [{ grantedAt: "desc" }, { id: "desc" }],
    take,
  });
  return rows
    .filter((g) => g.case.patientUserId === g.patientUserId)
    .map((g) => ({
      id: g.id,
      patientName: g.patient.name,
      purpose: g.purpose,
      expiresAt: g.expiresAt.toISOString(),
      viaClinic: g.recipientClinic?.name ?? null,
      records: g.records
        .map((r) => r.healthRecord)
        // A record that changed hands is no longer the patient's to share.
        .filter((r) => r.ownerUserId === g.patientUserId)
        .sort((a, b) => +b.recordDate - +a.recordDate)
        .map((r) => ({
          id: r.id,
          title: r.title,
          kind: r.kind,
          recordDate: r.recordDate.toISOString().slice(0, 10),
          url: `/api/v1/me/health-records/${r.id}`,
        })),
    }))
    .filter((g) => g.records.length > 0);
}
