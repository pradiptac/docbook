import { randomBytes } from "node:crypto";
import type { Prisma, PrismaClient } from "@docbook/database";
import { restrictedForOnline } from "@docbook/validation";
import { loadSafetyPatient } from "./safety";
import { AuthorizationError } from "../authz/permissions";

export {
  RESTRICTED_FOR_ONLINE,
  restrictedForOnline,
} from "@docbook/validation";

/**
 * E-prescription signing. A prescription is edited freely in the consult
 * workspace; "Sign and send" locks the content into a numbered version with a
 * verify code (QR). Any later change signs a new version and marks the earlier
 * one replaced, so a pharmacist scanning an old copy sees that it changed.
 */

type Db = PrismaClient | Prisma.TransactionClient;

export type RxSnapshotItem = {
  medicineName: string;
  genericName: string | null;
  form: string | null;
  strength: string;
  route: string | null;
  frequency: string;
  timing: string | null;
  duration: string;
  quantity: string | null;
  instructions: string | null;
};

export type RxSnapshot = {
  rxNumber: string | null;
  version: number;
  verifyCode: string | null;
  signedAt: string | null;
  letterhead: {
    kind: "clinic" | "doctor";
    title: string;
    tagline: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    footer: string | null;
    logoKey: string | null;
    color: string | null;
  };
  doctor: {
    name: string;
    qualifications: string | null;
    specialities: string | null;
    registration: string | null;
    signatureKey: string | null;
  };
  patient: {
    name: string;
    age: number | null;
    bookedBy: string | null;
    phone: string | null;
    allergies?: string[];
    /** pregnant | breastfeeding */
    pregnancy?: string | null;
    weightKg?: number | null;
  };
  visit: { date: string; modality: string; place: string | null };
  complaints: string | null;
  vitals: Record<string, string>;
  diagnosis: string | null;
  items: RxSnapshotItem[];
  advice: string | null;
  testsAdvised: string | null;
  followUpDate: string | null;
  notes: string | null;
};

/* ---------------- online-visit restrictions ---------------- */

export function assertAllowedForModality(
  modality: string,
  items: Array<{ medicineName: string; genericName?: string | null }>,
) {
  if (modality !== "TELEMEDICINE") return;
  const hits = restrictedForOnline(items);
  if (hits.length) {
    throw new AuthorizationError(
      "RESTRICTED_FOR_ONLINE",
      `${hits.join(", ")} can't be prescribed on an online consultation (Telemedicine Practice Guidelines). Ask the patient to visit in person.`,
      422,
    );
  }
}

/* ---------------- helpers ---------------- */

export function newVerifyCode(): string {
  // 10 characters from an unambiguous alphabet (no 0/O/1/I/L).
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  const bytes = randomBytes(10);
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}

async function nextRxNumber(db: Db, at: Date): Promise<string> {
  const rows = await db.$queryRaw<
    Array<{ n: bigint }>
  >`SELECT nextval('prescription_rx_seq') AS n`;
  const n = Number(rows[0]?.n ?? 0);
  return `RX-${at.getUTCFullYear()}-${String(n).padStart(6, "0")}`;
}

function maskPhone(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return null;
  return `${"•".repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`.slice(
    -10,
  );
}

function join(
  parts: Array<string | null | undefined>,
  sep = ", ",
): string | null {
  const s = parts
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(sep);
  return s || null;
}

const rxInclude = {
  items: { orderBy: { sortOrder: "asc" as const } },
  doctor: {
    select: {
      displayName: true,
      registrationCouncil: true,
      registrationNumber: true,
      signatureObjectKey: true,
      user: { select: { name: true, email: true, phone: true } },
      qualifications: {
        select: { degree: true, year: true },
        orderBy: { year: "asc" as const },
      },
      specialities: { select: { speciality: { select: { name: true } } } },
      locations: {
        orderBy: [
          { isPrimary: "desc" as const },
          { createdAt: "asc" as const },
        ],
      },
    },
  },
  appointment: {
    select: {
      startsAt: true,
      modality: true,
      familyMemberId: true,
      patient: { select: { name: true, phone: true } },
      familyMember: { select: { fullName: true, dateOfBirth: true } },
      visitNote: { select: { chiefComplaint: true, vitalsJson: true } },
      practiceLocation: true,
      clinicBranch: {
        select: {
          name: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          state: true,
          pinCode: true,
          clinic: {
            select: {
              name: true,
              contactPhone: true,
              contactEmail: true,
              logoObjectKey: true,
              brandPrimaryColor: true,
              letterheadTagline: true,
              letterheadFooter: true,
              registrationNumber: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.PrescriptionInclude;

type RxRow = Prisma.PrescriptionGetPayload<{ include: typeof rxInclude }>;

function ageFrom(dob: Date | null | undefined): number | null {
  if (!dob) return null;
  return Math.floor((Date.now() - dob.getTime()) / (365.25 * 86400_000));
}

/** Everything that gets printed, from the prescription as it stands now. */
export function buildSnapshot(row: RxRow): RxSnapshot {
  const appt = row.appointment;
  const doc = row.doctor;
  const doctorName = doc.displayName?.trim() || doc.user.name;
  const branch = appt.clinicBranch;
  const loc = appt.practiceLocation ?? doc.locations[0] ?? null;

  const letterhead: RxSnapshot["letterhead"] = branch
    ? {
        kind: "clinic",
        title: branch.clinic.name,
        tagline: join(
          [
            branch.clinic.letterheadTagline,
            branch.name && branch.name !== branch.clinic.name
              ? branch.name
              : null,
          ],
          " · ",
        ),
        address: join([
          branch.addressLine1,
          branch.addressLine2,
          branch.city,
          `${branch.state} ${branch.pinCode}`,
        ]),
        phone: branch.clinic.contactPhone,
        email: branch.clinic.contactEmail,
        footer: join(
          [
            branch.clinic.letterheadFooter,
            branch.clinic.registrationNumber
              ? `Clinic reg. no. ${branch.clinic.registrationNumber}`
              : null,
          ],
          " · ",
        ),
        logoKey: branch.clinic.logoObjectKey,
        color: branch.clinic.brandPrimaryColor,
      }
    : {
        kind: "doctor",
        title: doctorName,
        tagline: loc?.name ?? null,
        address: loc
          ? join([
              loc.addressLine1,
              loc.addressLine2,
              loc.city,
              `${loc.state} ${loc.pinCode}`,
            ])
          : null,
        phone: doc.user.phone,
        email: null,
        footer: null,
        logoKey: null,
        color: null,
      };

  return {
    rxNumber: row.rxNumber,
    version: row.currentVersion,
    verifyCode: null,
    signedAt: row.signedAt?.toISOString() ?? null,
    letterhead,
    doctor: {
      name: doctorName,
      qualifications: join(doc.qualifications.map((q) => q.degree)),
      specialities: join(doc.specialities.map((s) => s.speciality.name)),
      registration: doc.registrationNumber
        ? join(
            [`Reg. no. ${doc.registrationNumber}`, doc.registrationCouncil],
            " · ",
          )
        : null,
      signatureKey: doc.signatureObjectKey,
    },
    patient: {
      name: appt.familyMember?.fullName ?? appt.patient.name,
      age: ageFrom(appt.familyMember?.dateOfBirth),
      bookedBy: appt.familyMember ? appt.patient.name : null,
      phone: maskPhone(appt.patient.phone),
    },
    visit: {
      date: appt.startsAt.toISOString(),
      modality: appt.modality,
      place: branch
        ? join([
            branch.clinic.name,
            branch.name !== branch.clinic.name ? branch.name : null,
          ])
        : (loc?.name ?? null),
    },
    complaints: row.complaints ?? appt.visitNote?.chiefComplaint ?? null,
    vitals: (appt.visitNote?.vitalsJson as Record<string, string> | null) ?? {},
    diagnosis: row.diagnosis,
    items: row.items.map((i) => ({
      medicineName: i.medicineName,
      genericName: i.genericName,
      form: i.form,
      strength: i.dosage,
      route: i.route,
      frequency: i.frequency,
      timing: i.timing,
      duration: i.duration,
      quantity: i.quantity,
      instructions: i.instructions,
    })),
    // The consult workspace keeps advice in `notes`; print it as advice.
    advice: row.advice ?? row.notes,
    testsAdvised: row.testsAdvised,
    followUpDate: row.followUpDate
      ? row.followUpDate.toISOString().slice(0, 10)
      : null,
    notes: row.advice ? row.notes : null,
  };
}

/** Letterhead, doctor, patient and visit for any document printed for a visit (certificates). */
export async function visitSnapshot(db: Db, appointmentId: string): Promise<RxSnapshot> {
  const appt = await db.appointment.findUniqueOrThrow({
    where: { id: appointmentId },
    select: { ...rxInclude.appointment.select, doctor: rxInclude.doctor },
  });
  const { doctor, ...appointment } = appt;
  return buildSnapshot({
    rxNumber: null,
    currentVersion: 0,
    signedAt: null,
    complaints: null,
    diagnosis: null,
    advice: null,
    notes: null,
    testsAdvised: null,
    followUpDate: null,
    items: [],
    doctor,
    appointment,
  } as unknown as RxRow);
}

/**
 * Lock the prescription as it stands into a new signed version. Call inside
 * the transaction that saved it.
 */
export async function signPrescription(
  db: Db,
  prescriptionId: string,
  signedByUserId: string,
): Promise<{ version: number; verifyCode: string; rxNumber: string }> {
  const now = new Date();
  const current = await db.prescription.findUniqueOrThrow({
    where: { id: prescriptionId },
    select: { rxNumber: true, currentVersion: true },
  });
  const rxNumber = current.rxNumber ?? (await nextRxNumber(db, now));
  const version = current.currentVersion + 1;
  await db.prescriptionVersion.updateMany({
    where: { prescriptionId, replacedAt: null },
    data: { replacedAt: now },
  });
  const updated = await db.prescription.update({
    where: { id: prescriptionId },
    data: { rxNumber, currentVersion: version, signedAt: now },
    include: rxInclude,
  });
  const verifyCode = newVerifyCode();
  const base = buildSnapshot(updated);
  const safe = await loadSafetyPatient(db, {
    id: updated.appointmentId,
    patientUserId: updated.patientUserId,
    familyMemberId: updated.appointment.familyMemberId,
  }).catch(() => null);
  const allergies = safe?.profile.allergies ?? [];
  const snapshot = {
    ...base,
    patient: {
      ...base.patient,
      age: base.patient.age ?? (safe?.ageYears != null ? Math.floor(safe.ageYears) : null),
      allergies,
      pregnancy: safe?.profile.pregnancy ?? null,
      weightKg: safe?.weightKg ?? null,
    },
    verifyCode,
    version,
    rxNumber,
    signedAt: now.toISOString(),
  };
  await db.prescriptionVersion.create({
    data: {
      prescriptionId,
      version,
      verifyCode,
      snapshotJson: snapshot as unknown as Prisma.InputJsonValue,
      signedByUserId,
      signedAt: now,
    },
  });
  return { version, verifyCode, rxNumber };
}

/* ---------------- reading ---------------- */

/**
 * The printable prescription for someone allowed to see it: the patient, the
 * doctor, members of the clinic where the visit happened, or an admin.
 * Returns the latest signed version, or the unsigned content for prescriptions
 * written before e-signing.
 */
export async function loadPrescriptionForViewer(
  db: PrismaClient,
  viewer: { userId: string; isAdmin?: boolean },
  prescriptionId: string,
): Promise<{ snapshot: RxSnapshot; replaced: boolean }> {
  const rx = await db.prescription.findUnique({
    where: { id: prescriptionId },
    select: {
      patientUserId: true,
      doctor: { select: { userId: true } },
      appointment: { select: { clinicBranch: { select: { clinicId: true } } } },
      versions: { orderBy: { version: "desc" }, take: 1 },
    },
  });
  if (!rx)
    throw new AuthorizationError(
      "PRESCRIPTION_NOT_FOUND",
      "Prescription not found.",
      404,
    );
  let allowed =
    viewer.isAdmin === true ||
    rx.patientUserId === viewer.userId ||
    rx.doctor.userId === viewer.userId;
  const clinicId = rx.appointment.clinicBranch?.clinicId;
  if (!allowed && clinicId) {
    allowed = Boolean(
      await db.clinicMembership.findFirst({
        where: { clinicId, userId: viewer.userId },
        select: { id: true },
      }),
    );
  }
  if (!allowed)
    throw new AuthorizationError(
      "PRESCRIPTION_NOT_FOUND",
      "Prescription not found.",
      404,
    );

  const latest = rx.versions[0];
  if (latest)
    return {
      snapshot: latest.snapshotJson as unknown as RxSnapshot,
      replaced: Boolean(latest.replacedAt),
    };
  const row = await db.prescription.findUniqueOrThrow({
    where: { id: prescriptionId },
    include: rxInclude,
  });
  return { snapshot: buildSnapshot(row), replaced: false };
}

export type RxVerification = {
  valid: boolean;
  rxNumber: string | null;
  version: number;
  signedAt: string;
  replacedAt: string | null;
  latestVersion: number;
  doctor: {
    name: string;
    qualifications: string | null;
    registration: string | null;
  };
  issuedAt: string | null;
  patientInitials: string;
  visitDate: string;
  items: Array<{
    medicineName: string;
    genericName: string | null;
    strength: string;
    frequency: string;
    duration: string;
    quantity: string | null;
  }>;
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Patient";
  const first = parts[0]!;
  const rest = parts.slice(1).map((p) => `${p[0]!.toUpperCase()}.`);
  return [
    `${first[0]!.toUpperCase()}${"•".repeat(Math.max(2, Math.min(first.length - 1, 5)))}`,
    ...rest,
  ].join(" ");
}

/** Public verify page data for a QR code. Shows no contact details. */
export async function verifyPrescription(
  db: PrismaClient,
  code: string,
): Promise<RxVerification | null> {
  const clean = code
    .trim()
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .slice(0, 16);
  if (!clean) return null;
  const v = await db.prescriptionVersion.findUnique({
    where: { verifyCode: clean },
    include: { prescription: { select: { currentVersion: true } } },
  });
  if (!v) return null;
  const s = v.snapshotJson as unknown as RxSnapshot;
  return {
    valid: !v.replacedAt,
    rxNumber: s.rxNumber,
    version: v.version,
    signedAt: v.signedAt.toISOString(),
    replacedAt: v.replacedAt?.toISOString() ?? null,
    latestVersion: v.prescription.currentVersion,
    doctor: {
      name: s.doctor.name,
      qualifications: s.doctor.qualifications,
      registration: s.doctor.registration,
    },
    issuedAt:
      s.letterhead.kind === "clinic" ? s.letterhead.title : s.visit.place,
    patientInitials: initials(s.patient.name),
    visitDate: s.visit.date,
    items: s.items.map((i) => ({
      medicineName: i.medicineName,
      genericName: i.genericName,
      strength: i.strength,
      frequency: i.frequency,
      duration: i.duration,
      quantity: i.quantity ?? null,
    })),
  };
}

/* ---------------- letterhead settings and previews ---------------- */

const SAMPLE_BODY: Pick<
  RxSnapshot,
  | "patient"
  | "complaints"
  | "vitals"
  | "diagnosis"
  | "items"
  | "advice"
  | "testsAdvised"
  | "notes"
> = {
  patient: { name: "Sample Patient", age: 34, bookedBy: null, phone: null },
  complaints: "Fever for 3 days, sore throat",
  vitals: { bp: "124/82", pulse: "88", temp: "100.2" },
  diagnosis: "Acute viral fever",
  items: [
    {
      medicineName: "Paracetamol",
      genericName: null,
      form: "Tablet",
      strength: "650 mg",
      route: "Oral",
      frequency: "1-1-1",
      timing: "After food",
      duration: "5 days",
      quantity: "15 tablets",
      instructions: "Only if temperature is above 100 °F.",
    },
    {
      medicineName: "Cetirizine",
      genericName: null,
      form: "Tablet",
      strength: "10 mg",
      route: "Oral",
      frequency: "0-0-1",
      timing: "At bedtime",
      duration: "5 days",
      quantity: "5 tablets",
      instructions: null,
    },
  ],
  advice: "Drink plenty of water\nRest for 2–3 days",
  testsAdvised: "CBC",
  notes: null,
};

function sampleOf(
  letterhead: RxSnapshot["letterhead"],
  doctor: RxSnapshot["doctor"],
  place: string | null,
): RxSnapshot {
  const now = new Date();
  return {
    ...SAMPLE_BODY,
    rxNumber: `RX-${now.getUTCFullYear()}-000000`,
    version: 1,
    verifyCode: "SAMPLE0000",
    signedAt: now.toISOString(),
    letterhead,
    doctor,
    visit: { date: now.toISOString(), modality: "IN_PERSON", place },
    followUpDate: new Date(now.getTime() + 5 * 86400_000)
      .toISOString()
      .slice(0, 10),
  };
}

export async function getClinicLetterhead(
  db: PrismaClient,
  ownerUserId: string,
) {
  const m = await db.clinicMembership.findFirst({
    where: { userId: ownerUserId, role: "OWNER" },
    select: {
      clinic: {
        select: {
          letterheadTagline: true,
          letterheadFooter: true,
          logoObjectKey: true,
          brandPrimaryColor: true,
        },
      },
    },
  });
  if (!m)
    throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  return {
    tagline: m.clinic.letterheadTagline ?? "",
    footer: m.clinic.letterheadFooter ?? "",
    hasLogo: Boolean(m.clinic.logoObjectKey),
    color: m.clinic.brandPrimaryColor,
  };
}

export async function saveClinicLetterhead(
  db: PrismaClient,
  ownerUserId: string,
  input: { tagline?: string | null; footer?: string | null },
) {
  const m = await db.clinicMembership.findFirst({
    where: { userId: ownerUserId, role: "OWNER" },
    select: { clinicId: true },
  });
  if (!m)
    throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  const clean = (v: string | null | undefined, n: number) =>
    v?.replace(/\s+/g, " ").trim().slice(0, n) || null;
  await db.clinic.update({
    where: { id: m.clinicId },
    data: {
      letterheadTagline: clean(input.tagline, 120),
      letterheadFooter: clean(input.footer, 200),
    },
  });
  return getClinicLetterhead(db, ownerUserId);
}

/** A sample prescription on the clinic's letterhead (first branch). */
export async function clinicLetterheadSample(
  db: PrismaClient,
  ownerUserId: string,
): Promise<RxSnapshot> {
  const m = await db.clinicMembership.findFirst({
    where: { userId: ownerUserId, role: "OWNER" },
    select: {
      clinic: {
        select: {
          name: true,
          contactPhone: true,
          contactEmail: true,
          logoObjectKey: true,
          brandPrimaryColor: true,
          letterheadTagline: true,
          letterheadFooter: true,
          registrationNumber: true,
          branches: { orderBy: { createdAt: "asc" }, take: 1 },
        },
      },
    },
  });
  if (!m)
    throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  const c = m.clinic;
  const b = c.branches[0];
  return sampleOf(
    {
      kind: "clinic",
      title: c.name,
      tagline: join(
        [c.letterheadTagline, b && b.name !== c.name ? b.name : null],
        " · ",
      ),
      address: b
        ? join([
            b.addressLine1,
            b.addressLine2,
            b.city,
            `${b.state} ${b.pinCode}`,
          ])
        : null,
      phone: c.contactPhone,
      email: c.contactEmail,
      footer: join(
        [
          c.letterheadFooter,
          c.registrationNumber
            ? `Clinic reg. no. ${c.registrationNumber}`
            : null,
        ],
        " · ",
      ),
      logoKey: c.logoObjectKey,
      color: c.brandPrimaryColor,
    },
    {
      name: "Doctor's name",
      qualifications: "Qualifications",
      specialities: "Speciality",
      registration: "Reg. no. and council",
      signatureKey: null,
    },
    c.name,
  );
}

/** A sample prescription on the doctor's own letterhead, with their signature. */
export async function doctorLetterheadSample(
  db: PrismaClient,
  doctorUserId: string,
): Promise<RxSnapshot> {
  const doc = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: rxInclude.doctor.select,
  });
  if (!doc)
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  const name = doc.displayName?.trim() || doc.user.name;
  const loc = doc.locations[0] ?? null;
  return sampleOf(
    {
      kind: "doctor",
      title: name,
      tagline: loc?.name ?? null,
      address: loc
        ? join([
            loc.addressLine1,
            loc.addressLine2,
            loc.city,
            `${loc.state} ${loc.pinCode}`,
          ])
        : null,
      phone: doc.user.phone,
      email: null,
      footer: null,
      logoKey: null,
      color: null,
    },
    {
      name,
      qualifications: join(doc.qualifications.map((q) => q.degree)),
      specialities: join(doc.specialities.map((s) => s.speciality.name)),
      registration: doc.registrationNumber
        ? join(
            [`Reg. no. ${doc.registrationNumber}`, doc.registrationCouncil],
            " · ",
          )
        : null,
      signatureKey: doc.signatureObjectKey,
    },
    loc?.name ?? null,
  );
}

/** The verify code of each prescription's current signed version. */
export async function currentVerifyCodes(db: Db, prescriptionIds: string[]): Promise<Map<string, string>> {
  if (!prescriptionIds.length) return new Map();
  const rows = await db.prescriptionVersion.findMany({
    where: { prescriptionId: { in: prescriptionIds }, replacedAt: null },
    select: { prescriptionId: true, verifyCode: true },
  });
  return new Map(rows.map((r) => [r.prescriptionId, r.verifyCode]));
}
