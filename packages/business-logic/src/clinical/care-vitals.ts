import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getMemberClinic } from "../clinics/service";
import { resolveActingDoctor } from "../doctors/assistants";
import { VITAL_TYPES } from "../engagement/health-record";

/**
 * Readings the care team takes for a patient: blood pressure, pulse and
 * weight, taken by the doctor, the doctor's PA or assistant, or the clinic
 * desk (owner or staff). Each reading keeps its date and time and who took
 * it. Readings go on the patient's own record, so the patient sees them in
 * their health record and the doctor sees them in the consult view.
 */

export type CareSide = "doctor" | "clinic";

export const CARE_VITAL_TYPES = ["bp", "pulse", "weight"] as const;
export type CareVitalType = (typeof CARE_VITAL_TYPES)[number];

export type CareVitalsInput = {
  patientKey: string;
  /** ISO time the reading was taken; defaults to now. */
  takenAt?: string | null;
  systolic?: number | null;
  diastolic?: number | null;
  pulse?: number | null;
  weightKg?: number | null;
  note?: string | null;
};

/** One sitting: every reading taken together, newest first. */
export type CareVitalSet = {
  takenAt: string;
  recordedBy: string;
  recordedAs: "doctor" | "assistant" | "clinic" | "patient";
  bp: { systolic: number; diastolic: number } | null;
  pulse: number | null;
  weightKg: number | null;
  note: string | null;
};

const LIVE_STATUSES = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
  "NO_SHOW",
] as const;

function parseKey(key: string) {
  const [patientUserId, family] = key.split(":");
  if (!patientUserId) throw new AuthorizationError("NOT_FOUND", "Patient not found.", 404);
  return { patientUserId, familyMemberId: family ? family : null };
}

type Access = {
  patientUserId: string;
  familyMemberId: string | null;
  recordedAs: "doctor" | "assistant" | "clinic";
  doctorProfileId: string | null;
  clinicId: string | null;
  /** Readings this side may list. */
  where: { doctorProfileId: string } | { clinicId: string };
};

/**
 * Who may record and read: the doctor or their assistant (with "patients")
 * for anyone who has a visit with that doctor, and clinic owners and staff
 * for anyone who has a visit at their clinic.
 */
async function careAccess(db: PrismaClient, actorUserId: string, side: CareSide, patientKey: string): Promise<Access> {
  const { patientUserId, familyMemberId } = parseKey(patientKey);
  const now = new Date();
  const closest = <T extends { startsAt: Date }>(rows: T[]): T | undefined =>
    rows.sort((a, b) => Math.abs(a.startsAt.getTime() - now.getTime()) - Math.abs(b.startsAt.getTime() - now.getTime()))[0];

  if (side === "doctor") {
    const acting = await resolveActingDoctor(db, actorUserId, "patients");
    if (!acting) throw new AuthorizationError("FORBIDDEN", "Only the doctor or their assistant can do this.", 403);
    const visits = await db.appointment.findMany({
      where: { doctorProfileId: acting.doctorProfileId, patientUserId, familyMemberId, status: { in: [...LIVE_STATUSES] } },
      select: { startsAt: true, clinicBranch: { select: { clinicId: true } }, association: { select: { clinicId: true } } },
      orderBy: { startsAt: "desc" },
      take: 40,
    });
    if (!visits.length) throw new AuthorizationError("NOT_FOUND", "Patient not found.", 404);
    const near = closest(visits)!;
    return {
      patientUserId,
      familyMemberId,
      recordedAs: acting.as,
      doctorProfileId: acting.doctorProfileId,
      clinicId: near.association?.clinicId ?? near.clinicBranch?.clinicId ?? null,
      where: { doctorProfileId: acting.doctorProfileId },
    };
  }

  const clinic = await getMemberClinic(db, actorUserId);
  if (!clinic) throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  const visits = await db.appointment.findMany({
    where: {
      patientUserId,
      familyMemberId,
      status: { in: [...LIVE_STATUSES] },
      OR: [{ clinicBranch: { clinicId: clinic.id } }, { association: { clinicId: clinic.id } }],
    },
    select: { startsAt: true, doctorProfileId: true },
    orderBy: { startsAt: "desc" },
    take: 40,
  });
  if (!visits.length) throw new AuthorizationError("NOT_FOUND", "Patient not found.", 404);
  // The doctor of the visit nearest to now sees the reading too.
  const near = closest(visits)!;
  return {
    patientUserId,
    familyMemberId,
    recordedAs: "clinic",
    doctorProfileId: near.doctorProfileId,
    clinicId: clinic.id,
    where: { clinicId: clinic.id },
  };
}

function inRange(type: CareVitalType, value: unknown): number {
  const spec = VITAL_TYPES[type];
  const n = Number(value);
  if (!Number.isFinite(n) || n < spec.min || n > spec.max) {
    throw new AuthorizationError("VALIDATION_ERROR", `${spec.label} looks out of range.`, 400);
  }
  return Math.round(n * 10) / 10;
}

export async function recordCareVitals(
  db: PrismaClient,
  actorUserId: string,
  side: CareSide,
  input: CareVitalsInput,
): Promise<CareVitalSet> {
  const access = await careAccess(db, actorUserId, side, input.patientKey);

  const has = (v: unknown) => v !== null && v !== undefined && v !== "";
  const rows: { type: CareVitalType; value: number; value2: number | null }[] = [];
  if (has(input.systolic) || has(input.diastolic)) {
    const sys = inRange("bp", input.systolic);
    const dia = Number(input.diastolic);
    if (!Number.isFinite(dia) || dia < 20 || dia > 180 || dia >= sys) {
      throw new AuthorizationError("VALIDATION_ERROR", "Enter both blood pressure numbers, e.g. 120 / 80.", 400);
    }
    rows.push({ type: "bp", value: Math.round(sys), value2: Math.round(dia) });
  }
  if (has(input.pulse)) rows.push({ type: "pulse", value: Math.round(inRange("pulse", input.pulse)), value2: null });
  if (has(input.weightKg)) rows.push({ type: "weight", value: inRange("weight", input.weightKg), value2: null });
  if (!rows.length) {
    throw new AuthorizationError("VALIDATION_ERROR", "Enter at least one reading: blood pressure, pulse or weight.", 400);
  }

  const now = Date.now();
  let takenAt = input.takenAt ? new Date(input.takenAt) : new Date(now);
  if (Number.isNaN(takenAt.getTime())) takenAt = new Date(now);
  if (takenAt.getTime() > now + 5 * 60_000) {
    throw new AuthorizationError("VALIDATION_ERROR", "The reading time cannot be in the future.", 400);
  }
  if (takenAt.getTime() < now - 30 * 86_400_000) {
    throw new AuthorizationError("VALIDATION_ERROR", "Readings older than 30 days cannot be added here.", 400);
  }

  const actor = await db.user.findUnique({ where: { id: actorUserId }, select: { name: true, email: true } });
  const recordedByName = actor?.name?.trim() || actor?.email || "Care team";
  const note = input.note?.trim().slice(0, 200) || null;

  await db.$transaction(
    rows.map((r) =>
      db.vitalReading.create({
        data: {
          ownerUserId: access.patientUserId,
          familyMemberId: access.familyMemberId,
          type: r.type,
          value: r.value,
          value2: r.value2,
          note,
          takenAt,
          recordedByUserId: actorUserId,
          recordedAs: access.recordedAs,
          recordedByName,
          doctorProfileId: access.doctorProfileId,
          clinicId: access.clinicId,
        },
      }),
    ),
  );
  await db.auditLog.create({
    data: {
      actorId: actorUserId,
      action: "vitals.recorded",
      entityType: "patient",
      entityId: input.patientKey,
      metadata: { as: access.recordedAs, types: rows.map((r) => r.type), doctorProfileId: access.doctorProfileId, clinicId: access.clinicId },
    },
  });

  const pick = (t: CareVitalType) => rows.find((r) => r.type === t);
  return {
    takenAt: takenAt.toISOString(),
    recordedBy: recordedByName,
    recordedAs: access.recordedAs,
    bp: pick("bp") ? { systolic: pick("bp")!.value, diastolic: pick("bp")!.value2! } : null,
    pulse: pick("pulse")?.value ?? null,
    weightKg: pick("weight")?.value ?? null,
    note,
  };
}

/**
 * Readings for one patient as this side sees them: those taken by this
 * doctor's practice (or this clinic), grouped by sitting, newest first.
 */
export async function listCareVitals(
  db: PrismaClient,
  actorUserId: string,
  side: CareSide,
  patientKey: string,
  options: { limit?: number } = {},
): Promise<CareVitalSet[]> {
  const access = await careAccess(db, actorUserId, side, patientKey);
  const rows = await db.vitalReading.findMany({
    where: {
      ownerUserId: access.patientUserId,
      familyMemberId: access.familyMemberId,
      type: { in: [...CARE_VITAL_TYPES] },
      ...access.where,
    },
    orderBy: { takenAt: "desc" },
    take: 300,
  });

  const sets = new Map<string, CareVitalSet>();
  for (const r of rows) {
    const k = `${r.takenAt.toISOString()}|${r.recordedByUserId ?? ""}`;
    let set = sets.get(k);
    if (!set) {
      set = {
        takenAt: r.takenAt.toISOString(),
        recordedBy: r.recordedByName ?? "Patient",
        recordedAs: (r.recordedAs as CareVitalSet["recordedAs"]) ?? "patient",
        bp: null,
        pulse: null,
        weightKg: null,
        note: r.note,
      };
      sets.set(k, set);
    }
    if (r.type === "bp" && r.value2 != null) set.bp = { systolic: r.value, diastolic: r.value2 };
    if (r.type === "pulse") set.pulse = r.value;
    if (r.type === "weight") set.weightKg = r.value;
  }
  return [...sets.values()].slice(0, options.limit ?? 30);
}
