import type { Prisma, PrismaClient } from "@docbook/database";
import {
  ageInYears,
  checkRxSafety,
  type RxSafetyLine,
  type RxSafetyPatient,
  type RxSafetyWarning,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";

type Db = PrismaClient | Prisma.TransactionClient;

export const SEX_OPTIONS = ["female", "male", "other"] as const;
export const PREGNANCY_OPTIONS = ["pregnant", "breastfeeding"] as const;

export type HealthProfileDto = {
  familyMemberId: string | null;
  allergies: string[];
  sex: string | null;
  /** YYYY-MM-DD */
  dateOfBirth: string | null;
  pregnancy: string | null;
  pregnancyAt: string | null;
  updatedAt: string | null;
};

export type HealthProfileInput = {
  allergies?: unknown;
  sex?: unknown;
  dateOfBirth?: unknown;
  pregnancy?: unknown;
};

export const healthSubjectKey = (
  ownerUserId: string,
  familyMemberId: string | null | undefined,
) => `${ownerUserId}:${familyMemberId ?? "self"}`;

function toDto(
  row: {
    familyMemberId: string | null;
    allergies: string[];
    sex: string | null;
    dateOfBirth: Date | null;
    pregnancy: string | null;
    pregnancyAt: Date | null;
    updatedAt: Date;
  } | null,
  familyMemberId: string | null,
  memberDob?: Date | null,
): HealthProfileDto {
  const dob = row?.dateOfBirth ?? memberDob ?? null;
  return {
    familyMemberId,
    allergies: row?.allergies ?? [],
    sex: row?.sex ?? null,
    dateOfBirth: dob ? dob.toISOString().slice(0, 10) : null,
    pregnancy: row?.pregnancy ?? null,
    pregnancyAt: row?.pregnancyAt?.toISOString() ?? null,
    updatedAt: row?.updatedAt.toISOString() ?? null,
  };
}

function cleanInput(input: HealthProfileInput) {
  const allergies = Array.isArray(input.allergies)
    ? [
        ...new Map(
          input.allergies
            .filter((a): a is string => typeof a === "string")
            .map((a) => a.trim().replace(/\s+/g, " ").slice(0, 60))
            .filter(Boolean)
            .map((a) => [a.toLowerCase(), a] as const),
        ).values(),
      ].slice(0, 20)
    : undefined;
  const sex =
    input.sex === undefined
      ? undefined
      : typeof input.sex === "string" &&
          (SEX_OPTIONS as readonly string[]).includes(input.sex)
        ? input.sex
        : null;
  let dateOfBirth: Date | null | undefined;
  if (input.dateOfBirth !== undefined) {
    if (
      typeof input.dateOfBirth === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(input.dateOfBirth)
    ) {
      dateOfBirth = new Date(`${input.dateOfBirth}T00:00:00Z`);
      if (dateOfBirth > new Date())
        throw new AuthorizationError(
          "VALIDATION_ERROR",
          "Date of birth can't be in the future.",
          400,
        );
      if (
        Number.isNaN(dateOfBirth.getTime()) ||
        dateOfBirth.getUTCFullYear() < 1900
      ) {
        throw new AuthorizationError(
          "VALIDATION_ERROR",
          "Enter a real date of birth.",
          400,
        );
      }
    } else dateOfBirth = null;
  }
  const pregnancy =
    input.pregnancy === undefined
      ? undefined
      : typeof input.pregnancy === "string" &&
          (PREGNANCY_OPTIONS as readonly string[]).includes(input.pregnancy)
        ? input.pregnancy
        : null;
  return { allergies, sex, dateOfBirth, pregnancy };
}

async function assertMember(
  db: Db,
  ownerUserId: string,
  familyMemberId: string | null,
) {
  if (!familyMemberId) return null;
  const m = await db.patientFamilyMember.findFirst({
    where: { id: familyMemberId, patientProfile: { userId: ownerUserId } },
    select: { id: true, dateOfBirth: true, relationship: true },
  });
  if (!m)
    throw new AuthorizationError("NOT_FOUND", "Family member not found.", 404);
  return m;
}

/** A booking "for myself" may point at the SELF family row: that is the account holder. */
async function subjectMemberId(
  db: Db,
  familyMemberId: string | null,
): Promise<string | null> {
  if (!familyMemberId) return null;
  const m = await db.patientFamilyMember.findUnique({
    where: { id: familyMemberId },
    select: { relationship: true },
  });
  return m?.relationship === "SELF" ? null : familyMemberId;
}

export async function getHealthProfile(
  db: Db,
  ownerUserId: string,
  rawMemberId: string | null,
) {
  const familyMemberId = await subjectMemberId(db, rawMemberId);
  const member = await assertMember(db, ownerUserId, familyMemberId);
  const row = await db.patientHealthProfile.findUnique({
    where: { subjectKey: healthSubjectKey(ownerUserId, familyMemberId) },
  });
  return toDto(row, familyMemberId, member?.dateOfBirth);
}

/** The account holder and each family member, with their safety facts. */
export async function listHealthProfiles(db: Db, ownerUserId: string) {
  const [user, members, rows] = await Promise.all([
    db.user.findUnique({ where: { id: ownerUserId }, select: { name: true } }),
    db.patientFamilyMember.findMany({
      where: {
        patientProfile: { userId: ownerUserId },
        relationship: { not: "SELF" },
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        fullName: true,
        relationship: true,
        dateOfBirth: true,
      },
    }),
    db.patientHealthProfile.findMany({ where: { ownerUserId } }),
  ]);
  const byKey = new Map(rows.map((r) => [r.subjectKey, r]));
  return [
    {
      name: user?.name ?? "You",
      relationship: "SELF",
      ...toDto(byKey.get(healthSubjectKey(ownerUserId, null)) ?? null, null),
    },
    ...members.map((m) => ({
      name: m.fullName,
      relationship: m.relationship,
      ...toDto(
        byKey.get(healthSubjectKey(ownerUserId, m.id)) ?? null,
        m.id,
        m.dateOfBirth,
      ),
    })),
  ];
}

export async function saveHealthProfile(
  db: Db,
  actorUserId: string,
  ownerUserId: string,
  rawMemberId: string | null,
  input: HealthProfileInput,
) {
  await assertMember(db, ownerUserId, rawMemberId);
  const familyMemberId = await subjectMemberId(db, rawMemberId);
  const member = await assertMember(db, ownerUserId, familyMemberId);
  const c = cleanInput(input);
  const key = healthSubjectKey(ownerUserId, familyMemberId);
  const prev = await db.patientHealthProfile.findUnique({
    where: { subjectKey: key },
  });
  const sex = c.sex !== undefined ? c.sex : (prev?.sex ?? null);
  // Pregnancy only applies to women; a change of sex clears it.
  let pregnancy =
    c.pregnancy !== undefined ? c.pregnancy : (prev?.pregnancy ?? null);
  if (sex === "male") pregnancy = null;
  const pregnancyChanged = pregnancy !== (prev?.pregnancy ?? null);
  const data = {
    ...(c.allergies !== undefined ? { allergies: c.allergies } : {}),
    sex,
    ...(c.dateOfBirth !== undefined ? { dateOfBirth: c.dateOfBirth } : {}),
    pregnancy,
    ...(pregnancyChanged ? { pregnancyAt: pregnancy ? new Date() : null } : {}),
    updatedByUserId: actorUserId,
  };
  const row = await db.patientHealthProfile.upsert({
    where: { subjectKey: key },
    create: {
      ownerUserId,
      familyMemberId,
      subjectKey: key,
      allergies: c.allergies ?? [],
      ...data,
    },
    update: data,
  });
  return toDto(row, familyMemberId, member?.dateOfBirth);
}

/** What the checks need to know about the person a visit is for. */
export async function loadSafetyPatient(
  db: Db,
  input: { id: string; patientUserId: string; familyMemberId: string | null },
): Promise<
  RxSafetyPatient & {
    profile: HealthProfileDto;
    weightFrom: "visit" | "record" | null;
  }
> {
  const appt = {
    ...input,
    familyMemberId: await subjectMemberId(db, input.familyMemberId),
  };
  const [row, member, note, intake, reading] = await Promise.all([
    db.patientHealthProfile.findUnique({
      where: {
        subjectKey: healthSubjectKey(appt.patientUserId, appt.familyMemberId),
      },
    }),
    appt.familyMemberId
      ? db.patientFamilyMember.findUnique({
          where: { id: appt.familyMemberId },
          select: { dateOfBirth: true },
        })
      : null,
    db.visitNote.findUnique({
      where: { appointmentId: appt.id },
      select: { vitalsJson: true },
    }),
    db.preVisitIntake.findUnique({
      where: { appointmentId: appt.id },
      select: { allergies: true },
    }),
    db.vitalReading.findFirst({
      where: {
        ownerUserId: appt.patientUserId,
        familyMemberId: appt.familyMemberId,
        type: "weight",
        takenAt: { gte: new Date(Date.now() - 180 * 86_400_000) },
      },
      orderBy: { takenAt: "desc" },
      select: { value: true },
    }),
  ]);
  const profile = toDto(row, appt.familyMemberId, member?.dateOfBirth);
  const visitWeight = Number.parseFloat(
    String((note?.vitalsJson as Record<string, unknown> | null)?.weight ?? ""),
  );
  const weightKg =
    Number.isFinite(visitWeight) && visitWeight > 0
      ? visitWeight
      : (reading?.value ?? null);
  return {
    profile,
    ageYears: ageInYears(profile.dateOfBirth),
    weightKg,
    weightFrom:
      Number.isFinite(visitWeight) && visitWeight > 0
        ? "visit"
        : reading
          ? "record"
          : null,
    sex: profile.sex,
    pregnancy: profile.pregnancy,
    allergies: [
      ...profile.allergies,
      ...(intake?.allergies ? [intake.allergies] : []),
    ],
  };
}

/**
 * Fill in generic name, strength and form from the medicine list when the
 * doctor typed only a brand ("Dolo 650"), and attach known brand names.
 */
export async function resolveSafetyLines(
  db: Db,
  items: Array<{
    medicineName: string;
    dosage?: string | null;
    genericName?: string | null;
    form?: string | null;
    frequency?: string | null;
    duration?: string | null;
    instructions?: string | null;
  }>,
): Promise<RxSafetyLine[]> {
  const firstWords = [
    ...new Set(
      items
        .map((i) => i.medicineName.trim().toLowerCase().split(/\s+/)[0] ?? "")
        .filter((w) => w.length >= 3),
    ),
  ];
  const rows = firstWords.length
    ? await db.medicineCatalog.findMany({
        where: {
          active: true,
          OR: firstWords.map((w) => ({ searchText: { contains: w } })),
        },
        select: { name: true, strength: true, form: true, brands: true },
        take: 200,
      })
    : [];
  return items.map((i) => {
    const name = i.medicineName.trim().toLowerCase();
    const row =
      rows.find((r) => r.brands.some((b) => b.toLowerCase() === name)) ??
      rows.find(
        (r) =>
          r.name.toLowerCase() === name &&
          (!i.dosage || r.strength === i.dosage),
      ) ??
      rows.find((r) => r.name.toLowerCase() === name);
    return {
      medicineName: i.medicineName,
      genericName: i.genericName?.trim() || row?.name || null,
      dosage: i.dosage?.trim() || row?.strength || null,
      form: i.form?.trim() || row?.form || null,
      frequency: i.frequency ?? null,
      duration: i.duration ?? null,
      instructions: i.instructions ?? null,
      brands: row?.brands ?? [],
    };
  });
}

async function doctorAppointment(
  db: Db,
  doctorUserId: string,
  appointmentId: string,
) {
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, doctor: { userId: doctorUserId } },
    select: { id: true, patientUserId: true, familyMemberId: true },
  });
  if (!appt)
    throw new AuthorizationError("NOT_FOUND", "Appointment not found.", 404);
  return {
    ...appt,
    familyMemberId: await subjectMemberId(db, appt.familyMemberId),
  };
}

export type SafetyResult = {
  warnings: RxSafetyWarning[];
  patient: {
    ageYears: number | null;
    weightKg: number | null;
    weightFrom: "visit" | "record" | null;
    profile: HealthProfileDto;
    intakeAllergies: string | null;
  };
};

/** Run the checks for a consult's draft prescription. */
export async function checkConsultSafety(
  db: Db,
  doctorUserId: string,
  appointmentId: string,
  items: Parameters<typeof resolveSafetyLines>[1],
  /** Weight typed in this visit but not saved yet. */
  opts: { weightKg?: number | null } = {},
): Promise<SafetyResult> {
  const appt = await doctorAppointment(db, doctorUserId, appointmentId);
  const filled = items.filter((i) => i.medicineName?.trim());
  const [patient, lines, intake] = await Promise.all([
    loadSafetyPatient(db, appt),
    resolveSafetyLines(db, filled),
    db.preVisitIntake.findUnique({
      where: { appointmentId: appt.id },
      select: { allergies: true },
    }),
  ]);
  if (opts.weightKg) {
    patient.weightKg = opts.weightKg;
    patient.weightFrom = "visit";
  }
  const warnings = checkRxSafety(lines, patient);
  // Report lines against the doctor's own numbering (blank lines skipped).
  const map = items
    .map((i, idx) => (i.medicineName?.trim() ? idx : -1))
    .filter((x) => x >= 0);
  return {
    warnings: warnings.map((w) => ({
      ...w,
      lines: w.lines.map((l) => map[l] ?? l),
    })),
    patient: {
      ageYears: patient.ageYears,
      weightKg: patient.weightKg,
      weightFrom: patient.weightFrom,
      profile: patient.profile,
      intakeAllergies: intake?.allergies ?? null,
    },
  };
}

/** The doctor updates the patient's allergies, sex, date of birth or pregnancy from the consult. */
export async function saveHealthProfileFromConsult(
  db: Db,
  doctorUserId: string,
  appointmentId: string,
  input: HealthProfileInput,
) {
  const appt = await doctorAppointment(db, doctorUserId, appointmentId);
  return saveHealthProfile(
    db,
    doctorUserId,
    appt.patientUserId,
    appt.familyMemberId,
    input,
  );
}
