import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "../engagement/inbox";
import { formatIstDate } from "../utils/date-format";
import { newVerifyCode, visitSnapshot, type RxSnapshot } from "./esign";

/**
 * Medical certificates: sick leave ("needs rest from … to …") and fitness
 * ("fit to resume from …"). Printed on the visit's letterhead with the
 * doctor's signature and a QR code that opens /cert/<code>.
 */

export const CERT_KINDS = ["SICK_LEAVE", "FITNESS"] as const;
export type CertKind = (typeof CERT_KINDS)[number];

export const CERT_TITLE: Record<CertKind, string> = {
  SICK_LEAVE: "Medical certificate",
  FITNESS: "Fitness certificate",
};

export type CertificateInput = {
  kind?: unknown;
  restFrom?: unknown;
  restTo?: unknown;
  fitFrom?: unknown;
  diagnosis?: unknown;
  remarks?: unknown;
};

export type CertificateDto = {
  id: string;
  appointmentId: string;
  kind: CertKind;
  title: string;
  certNumber: string;
  verifyCode: string;
  restFrom: string | null;
  restTo: string | null;
  fitFrom: string | null;
  days: number | null;
  diagnosis: string | null;
  remarks: string | null;
  createdAt: string;
  revokedAt: string | null;
};

const ISSUABLE = ["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"] as const;
const DAY = 86400_000;

function bad(message: string): never {
  throw new AuthorizationError("VALIDATION_ERROR", message, 400);
}

function dateOnly(v: unknown, label: string): Date | null {
  if (v == null || v === "") return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v))
    bad(`${label} must be a date.`);
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) bad(`${label} must be a date.`);
  return d;
}

function text(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t || null;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const nice = (d: Date) => formatIstDate(`${ymd(d)}T06:00:00Z`);

export function daysInclusive(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY) + 1;
}

/** Checks the form and returns clean values. Visit date anchors the allowed range. */
export function parseCertificateInput(
  input: CertificateInput,
  visitDate: Date,
) {
  const kind = String(input.kind ?? "") as CertKind;
  if (!CERT_KINDS.includes(kind)) bad("Choose sick leave or fitness.");
  const visitDay = new Date(`${ymd(visitDate)}T00:00:00Z`);
  const earliest = new Date(visitDay.getTime() - 7 * DAY);
  const diagnosis = text(input.diagnosis, 200);
  const remarks = text(input.remarks, 500);
  if (kind === "SICK_LEAVE") {
    const restFrom = dateOnly(input.restFrom, "Rest from");
    const restTo = dateOnly(input.restTo, "Rest until");
    if (!restFrom || !restTo) bad("Enter the rest dates.");
    if (restTo < restFrom) bad("Rest until must be on or after rest from.");
    if (restFrom < earliest)
      bad("Rest can start at most 7 days before the visit.");
    if (daysInclusive(restFrom, restTo) > 90)
      bad("Sick leave can be at most 90 days.");
    return { kind, restFrom, restTo, fitFrom: null, diagnosis, remarks };
  }
  const fitFrom = dateOnly(input.fitFrom, "Fit from");
  if (!fitFrom) bad("Enter the date they can resume.");
  if (fitFrom < earliest)
    bad("Fit from can be at most 7 days before the visit.");
  return { kind, restFrom: null, restTo: null, fitFrom, diagnosis, remarks };
}

/** The sentence printed on the certificate. */
export function certificateStatement(
  c: {
    kind: CertKind;
    restFrom: Date | null;
    restTo: Date | null;
    fitFrom: Date | null;
    diagnosis: string | null;
  },
  patient: { name: string; age: number | null },
  visitDate: string,
): string {
  const who = `${patient.name}${patient.age != null ? `, aged ${patient.age} years,` : ""}`;
  const seen = `This is to certify that ${who} was examined by me on ${formatIstDate(visitDate)}`;
  const dx = c.diagnosis
    ? ` and was found to be suffering from ${c.diagnosis}`
    : "";
  if (c.kind === "SICK_LEAVE" && c.restFrom && c.restTo) {
    const n = daysInclusive(c.restFrom, c.restTo);
    return `${seen}${dx}. In my opinion, they need rest from ${nice(c.restFrom)} to ${nice(c.restTo)} (${n} day${n === 1 ? "" : "s"}) to recover.`;
  }
  return `${seen}${dx ? ` and treated for ${c.diagnosis}` : ""}. In my opinion, they are fit to resume normal duties from ${nice(c.fitFrom!)}.`;
}

type CertRow = Prisma.MedicalCertificateGetPayload<object>;

export function certificateDto(c: CertRow): CertificateDto {
  const kind = c.kind as CertKind;
  return {
    id: c.id,
    appointmentId: c.appointmentId,
    kind,
    title: CERT_TITLE[kind] ?? "Medical certificate",
    certNumber: c.certNumber,
    verifyCode: c.verifyCode,
    restFrom: c.restFrom ? ymd(c.restFrom) : null,
    restTo: c.restTo ? ymd(c.restTo) : null,
    fitFrom: c.fitFrom ? ymd(c.fitFrom) : null,
    days: c.restFrom && c.restTo ? daysInclusive(c.restFrom, c.restTo) : null,
    diagnosis: c.diagnosis,
    remarks: c.remarks,
    createdAt: c.createdAt.toISOString(),
    revokedAt: c.revokedAt?.toISOString() ?? null,
  };
}

async function nextCertNumber(db: PrismaClient, at: Date): Promise<string> {
  const rows = await db.$queryRaw<
    Array<{ n: bigint }>
  >`SELECT nextval('medical_certificate_seq') AS n`;
  return `MC-${at.getUTCFullYear()}-${String(Number(rows[0]?.n ?? 0)).padStart(6, "0")}`;
}

async function doctorVisit(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
) {
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, doctor: { userId: doctorUserId } },
    select: {
      id: true,
      status: true,
      startsAt: true,
      doctorProfileId: true,
      patientUserId: true,
      prescription: { select: { diagnosis: true } },
    },
  });
  if (!appt) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  return appt;
}

/** Doctor issues a certificate for one of their visits. */
export async function issueCertificate(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
  input: CertificateInput,
  now = new Date(),
): Promise<CertificateDto> {
  const appt = await doctorVisit(db, doctorUserId, appointmentId);
  if (!(ISSUABLE as readonly string[]).includes(appt.status)) {
    throw new AuthorizationError(
      "VISIT_NOT_SEEN",
      "Certificates can be issued once the patient has been seen.",
      409,
    );
  }
  const clean = parseCertificateInput(input, appt.startsAt);
  const base = await visitSnapshot(db, appt.id);
  const certNumber = await nextCertNumber(db, now);
  const verifyCode = newVerifyCode();
  const snapshot: RxSnapshot = {
    ...base,
    rxNumber: certNumber,
    version: 1,
    verifyCode,
    signedAt: now.toISOString(),
    diagnosis: clean.diagnosis,
  };
  const row = await db.medicalCertificate.create({
    data: {
      appointmentId: appt.id,
      doctorProfileId: appt.doctorProfileId,
      patientUserId: appt.patientUserId,
      kind: clean.kind,
      certNumber,
      verifyCode,
      restFrom: clean.restFrom,
      restTo: clean.restTo,
      fitFrom: clean.fitFrom,
      diagnosis: clean.diagnosis,
      remarks: clean.remarks,
      snapshotJson: snapshot as unknown as Prisma.InputJsonValue,
      issuedByUserId: doctorUserId,
      createdAt: now,
    },
  });
  await notifyUser(
    db,
    {
      userId: appt.patientUserId,
      kind: "health",
      title: `${CERT_TITLE[clean.kind]} ready`,
      body: `${base.doctor.name} issued a ${CERT_TITLE[clean.kind].toLowerCase()} (${certNumber}). Open your visit to download it.`,
      href: `/patient/visit/${appt.id}`,
    },
    { now },
  ).catch(() => undefined);
  return certificateDto(row);
}

export async function listVisitCertificates(
  db: PrismaClient,
  viewer: { userId: string },
  appointmentId: string,
): Promise<CertificateDto[]> {
  const rows = await db.medicalCertificate.findMany({
    where: {
      appointmentId,
      OR: [
        { patientUserId: viewer.userId },
        { appointment: { doctor: { userId: viewer.userId } } },
      ],
    },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(certificateDto);
}

/** Every certificate this doctor has issued, newest first, with who it was for. */
export async function listDoctorCertificates(
  db: PrismaClient,
  doctorUserId: string,
  take = 1000,
) {
  const rows = await db.medicalCertificate.findMany({
    where: { appointment: { doctor: { userId: doctorUserId } } },
    orderBy: { createdAt: "desc" },
    take,
    include: {
      appointment: {
        select: {
          startsAt: true,
          patient: { select: { name: true } },
          familyMember: { select: { fullName: true } },
        },
      },
    },
  });
  return rows.map((r) => ({
    ...certificateDto(r),
    patient: r.appointment.familyMember?.fullName ?? r.appointment.patient.name,
    visitAt: r.appointment.startsAt.toISOString(),
  }));
}
export type DoctorCertificate = Awaited<ReturnType<typeof listDoctorCertificates>>[number];

/** Doctor withdraws a certificate; its QR then shows "withdrawn". */
export async function revokeCertificate(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  now = new Date(),
) {
  const c = await db.medicalCertificate.findFirst({
    where: { id, appointment: { doctor: { userId: doctorUserId } } },
  });
  if (!c)
    throw new AuthorizationError("NOT_FOUND", "Certificate not found.", 404);
  if (c.revokedAt) return certificateDto(c);
  return certificateDto(
    await db.medicalCertificate.update({
      where: { id },
      data: { revokedAt: now },
    }),
  );
}

/** The certificate and what to print, for the patient, doctor, clinic team or an admin. */
export async function loadCertificateForViewer(
  db: PrismaClient,
  viewer: { userId: string; isAdmin?: boolean },
  id: string,
) {
  const c = await db.medicalCertificate.findUnique({
    where: { id },
    include: {
      appointment: {
        select: {
          doctor: { select: { userId: true } },
          clinicBranch: { select: { clinicId: true } },
        },
      },
    },
  });
  if (!c)
    throw new AuthorizationError("NOT_FOUND", "Certificate not found.", 404);
  let allowed =
    viewer.isAdmin === true ||
    c.patientUserId === viewer.userId ||
    c.appointment.doctor.userId === viewer.userId;
  const clinicId = c.appointment.clinicBranch?.clinicId;
  if (!allowed && clinicId) {
    allowed = Boolean(
      await db.clinicMembership.findFirst({
        where: { clinicId, userId: viewer.userId },
        select: { id: true },
      }),
    );
  }
  if (!allowed)
    throw new AuthorizationError("NOT_FOUND", "Certificate not found.", 404);
  const snapshot = c.snapshotJson as unknown as RxSnapshot;
  const kind = c.kind as CertKind;
  return {
    certificate: certificateDto(c),
    snapshot,
    print: {
      title: CERT_TITLE[kind] ?? "Medical certificate",
      statement: certificateStatement(
        {
          kind,
          restFrom: c.restFrom,
          restTo: c.restTo,
          fitFrom: c.fitFrom,
          diagnosis: c.diagnosis,
        },
        snapshot.patient,
        snapshot.visit.date,
      ),
      remarks: c.remarks,
    },
  };
}

export type CertVerification = {
  valid: boolean;
  title: string;
  certNumber: string;
  issuedAt: string;
  revokedAt: string | null;
  doctor: {
    name: string;
    qualifications: string | null;
    registration: string | null;
  };
  place: string | null;
  patientInitials: string;
  visitDate: string;
  restFrom: string | null;
  restTo: string | null;
  days: number | null;
  fitFrom: string | null;
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Patient";
  const first = parts[0]!;
  return [
    `${first[0]!.toUpperCase()}${"•".repeat(Math.max(2, Math.min(first.length - 1, 5)))}`,
    ...parts.slice(1).map((p) => `${p[0]!.toUpperCase()}.`),
  ].join(" ");
}

/** Public check for the QR code. No diagnosis or contact details. */
export async function verifyCertificate(
  db: PrismaClient,
  code: string,
): Promise<CertVerification | null> {
  const clean = code
    .trim()
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .slice(0, 16);
  if (!clean) return null;
  const c = await db.medicalCertificate.findUnique({
    where: { verifyCode: clean },
  });
  if (!c) return null;
  const s = c.snapshotJson as unknown as RxSnapshot;
  const dto = certificateDto(c);
  return {
    valid: !c.revokedAt,
    title: dto.title,
    certNumber: c.certNumber,
    issuedAt: c.createdAt.toISOString(),
    revokedAt: dto.revokedAt,
    doctor: {
      name: s.doctor.name,
      qualifications: s.doctor.qualifications,
      registration: s.doctor.registration,
    },
    place: s.letterhead.kind === "clinic" ? s.letterhead.title : s.visit.place,
    patientInitials: initials(s.patient.name),
    visitDate: s.visit.date,
    restFrom: dto.restFrom,
    restTo: dto.restTo,
    days: dto.days,
    fitFrom: dto.fitFrom,
  };
}
