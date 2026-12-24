import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";

/** Vitals an assistant can record before the doctor sees the patient. */
export const INTAKE_VITALS = [
  "bp",
  "pulse",
  "temp",
  "spo2",
  "weight",
  "sugar",
] as const;
export type IntakeVitals = Partial<
  Record<(typeof INTAKE_VITALS)[number], string>
>;

const OPEN_STATUSES = ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] as const;

function clean(
  vitals: Record<string, unknown> | null | undefined,
): IntakeVitals {
  const out: IntakeVitals = {};
  for (const k of INTAKE_VITALS) {
    const v = vitals?.[k];
    if (typeof v === "string" || typeof v === "number") {
      const s = String(v).trim().slice(0, 20);
      if (s) out[k] = s;
    }
  }
  return out;
}

/** Today's open visits with what has been recorded so far. */
export async function listVisitIntakeForDay(
  db: PrismaClient,
  doctorProfileId: string,
  dayStart: Date,
  dayEnd: Date,
) {
  const rows = await db.appointment.findMany({
    where: {
      doctorProfileId,
      startsAt: { gte: dayStart, lt: dayEnd },
      status: { in: [...OPEN_STATUSES] },
    },
    orderBy: [{ tokenNumber: "asc" }, { startsAt: "asc" }],
    select: {
      id: true,
      startsAt: true,
      status: true,
      tokenNumber: true,
      patient: { select: { name: true } },
      visitNote: { select: { chiefComplaint: true, vitalsJson: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    startsAt: r.startsAt.toISOString(),
    status: r.status,
    tokenNumber: r.tokenNumber,
    patientName: r.patient?.name ?? "Patient",
    chiefComplaint: r.visitNote?.chiefComplaint ?? "",
    vitals: clean(r.visitNote?.vitalsJson as Record<string, unknown> | null),
  }));
}

/**
 * Save the reason for the visit and vitals. Assistants can only touch these
 * two fields: examination, diagnosis, plan and the prescription stay the
 * doctor's. Vitals merge into what is already there.
 */
export async function saveVisitIntake(
  db: PrismaClient,
  input: {
    doctorProfileId: string;
    actorUserId: string;
    appointmentId: string;
  },
  data: {
    chiefComplaint?: string | null;
    vitals?: Record<string, unknown> | null;
  },
) {
  const appt = await db.appointment.findUnique({
    where: { id: input.appointmentId },
    select: {
      id: true,
      doctorProfileId: true,
      status: true,
      visitNote: { select: { vitalsJson: true } },
    },
  });
  if (!appt || appt.doctorProfileId !== input.doctorProfileId) {
    throw new AuthorizationError("NOT_FOUND", "Appointment not found.", 404);
  }
  if (!(OPEN_STATUSES as readonly string[]).includes(appt.status)) {
    throw new AuthorizationError(
      "INVALID_STATE",
      "Vitals can only be recorded before the visit is finished.",
      409,
    );
  }
  const complaint =
    typeof data.chiefComplaint === "string"
      ? data.chiefComplaint.trim().slice(0, 500)
      : undefined;
  const vitals = {
    ...clean(appt.visitNote?.vitalsJson as Record<string, unknown> | null),
    ...clean(data.vitals ?? null),
  } as Prisma.InputJsonValue;
  const row = await db.visitNote.upsert({
    where: { appointmentId: appt.id },
    create: {
      appointmentId: appt.id,
      authorUserId: input.actorUserId,
      chiefComplaint: complaint || null,
      vitalsJson: vitals,
    },
    update: {
      ...(complaint !== undefined ? { chiefComplaint: complaint || null } : {}),
      vitalsJson: vitals,
    },
    select: { chiefComplaint: true, vitalsJson: true },
  });
  return {
    chiefComplaint: row.chiefComplaint ?? "",
    vitals: clean(row.vitalsJson as Record<string, unknown> | null),
  };
}
