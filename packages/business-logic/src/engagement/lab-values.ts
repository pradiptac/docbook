import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { istDateString } from "./dates";

/**
 * Lab results the patient types in from a report (HbA1c, TSH, Hb, lipids, …),
 * kept per family member so each test shows a trend and a flag against the
 * usual adult range. Ranges are general guides; the doctor interprets them.
 */

export type LabTestSpec = {
  label: string;
  unit: string;
  /** Usual adult range; null means no bound on that side. */
  low: number | null;
  high: number | null;
  /** Plausible input bounds. */
  min: number;
  max: number;
  decimals: number;
};

export const LAB_TESTS = {
  hba1c: {
    label: "HbA1c",
    unit: "%",
    low: null,
    high: 5.6,
    min: 3,
    max: 20,
    decimals: 1,
  },
  fbs: {
    label: "Fasting glucose",
    unit: "mg/dL",
    low: 70,
    high: 99,
    min: 20,
    max: 700,
    decimals: 0,
  },
  tsh: {
    label: "TSH",
    unit: "mIU/L",
    low: 0.4,
    high: 4.0,
    min: 0,
    max: 150,
    decimals: 2,
  },
  hb: {
    label: "Haemoglobin",
    unit: "g/dL",
    low: 12,
    high: 17,
    min: 2,
    max: 25,
    decimals: 1,
  },
  chol: {
    label: "Total cholesterol",
    unit: "mg/dL",
    low: null,
    high: 200,
    min: 50,
    max: 600,
    decimals: 0,
  },
  ldl: {
    label: "LDL cholesterol",
    unit: "mg/dL",
    low: null,
    high: 100,
    min: 10,
    max: 400,
    decimals: 0,
  },
  hdl: {
    label: "HDL cholesterol",
    unit: "mg/dL",
    low: 40,
    high: null,
    min: 5,
    max: 150,
    decimals: 0,
  },
  tg: {
    label: "Triglycerides",
    unit: "mg/dL",
    low: null,
    high: 150,
    min: 10,
    max: 3000,
    decimals: 0,
  },
  creatinine: {
    label: "Creatinine",
    unit: "mg/dL",
    low: 0.6,
    high: 1.3,
    min: 0.1,
    max: 20,
    decimals: 2,
  },
  uric: {
    label: "Uric acid",
    unit: "mg/dL",
    low: 3.5,
    high: 7.2,
    min: 0.5,
    max: 20,
    decimals: 1,
  },
  vitd: {
    label: "Vitamin D",
    unit: "ng/mL",
    low: 30,
    high: 100,
    min: 1,
    max: 200,
    decimals: 0,
  },
  b12: {
    label: "Vitamin B12",
    unit: "pg/mL",
    low: 200,
    high: 900,
    min: 20,
    max: 3000,
    decimals: 0,
  },
} satisfies Record<string, LabTestSpec>;

export type LabTestKey = keyof typeof LAB_TESTS;
export type LabFlag = "low" | "high" | "normal";

export function labFlag(test: LabTestKey, value: number): LabFlag {
  const s: LabTestSpec = LAB_TESTS[test];
  if (s.low != null && value < s.low) return "low";
  if (s.high != null && value > s.high) return "high";
  return "normal";
}

export function labRangeText(test: LabTestKey): string {
  const s: LabTestSpec = LAB_TESTS[test];
  if (s.low != null && s.high != null) return `${s.low}–${s.high} ${s.unit}`;
  if (s.high != null) return `below ${s.high} ${s.unit}`;
  return `above ${s.low} ${s.unit}`;
}

export type LabTrend = {
  test: LabTestKey;
  label: string;
  unit: string;
  range: string;
  points: Array<{
    id: string;
    date: string;
    value: number;
    flag: LabFlag;
    mine: boolean;
  }>;
  latest: { date: string; value: number; flag: LabFlag };
  /** Change from the result before the latest, or null. */
  change: number | null;
};

async function ownMember(
  db: PrismaClient,
  userId: string,
  familyMemberId: string | null | undefined,
) {
  if (!familyMemberId) return null;
  const m = await db.patientFamilyMember.findFirst({
    where: { id: familyMemberId, patientProfile: { userId } },
    select: { id: true },
  });
  if (!m)
    throw new AuthorizationError(
      "FAMILY_MEMBER_NOT_FOUND",
      "Family member not found.",
      404,
    );
  return m.id;
}

export async function addLabValue(
  db: PrismaClient,
  userId: string,
  input: {
    test?: unknown;
    value?: unknown;
    takenOn?: unknown;
    familyMemberId?: unknown;
    note?: unknown;
    /** The uploaded report it was read from (owner's own). */
    recordId?: string | null;
  },
  now = new Date(),
) {
  const test = String(input.test ?? "") as LabTestKey;
  const spec: LabTestSpec | undefined = LAB_TESTS[test];
  if (!spec)
    throw new AuthorizationError("VALIDATION_ERROR", "Choose a test.", 400);
  const typed = String(input.value ?? "").trim();
  if (!/^\d+(\.\d+)?$/.test(typed))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `Enter the ${spec.label} result as a number, for example ${spec.min} to ${spec.max}.`,
      400,
    );
  const value = Number(typed);
  if (value < spec.min || value > spec.max) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `${spec.label} must be between ${spec.min} and ${spec.max} ${spec.unit}. Check the number and the unit.`,
      400,
    );
  }
  const takenOn =
    typeof input.takenOn === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(input.takenOn)
      ? input.takenOn
      : istDateString(now);
  if (takenOn > istDateString(now))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The test date can't be in the future.",
      400,
    );
  const familyMemberId = await ownMember(
    db,
    userId,
    typeof input.familyMemberId === "string" ? input.familyMemberId : null,
  );
  const row = await db.labValue.create({
    data: {
      ownerUserId: userId,
      familyMemberId,
      test,
      value: Number(value.toFixed(spec.decimals)),
      takenOn: new Date(`${takenOn}T00:00:00Z`),
      recordId: input.recordId ?? null,
      note:
        typeof input.note === "string"
          ? input.note.trim().slice(0, 200) || null
          : null,
    },
  });
  return {
    id: row.id,
    test,
    value: row.value,
    takenOn,
    flag: labFlag(test, row.value),
  };
}

export async function deleteLabValue(
  db: PrismaClient,
  userId: string,
  id: string,
) {
  const res = await db.labValue.deleteMany({
    where: { id, ownerUserId: userId },
  });
  if (!res.count)
    throw new AuthorizationError("NOT_FOUND", "Result not found.", 404);
  return { ok: true as const };
}

function trends(
  rows: Array<{ id: string; test: string; value: number; takenOn: Date }>,
  mine: boolean,
): LabTrend[] {
  const by = new Map<LabTestKey, typeof rows>();
  for (const r of rows) {
    if (!(r.test in LAB_TESTS)) continue;
    const k = r.test as LabTestKey;
    by.set(k, [...(by.get(k) ?? []), r]);
  }
  const order = Object.keys(LAB_TESTS) as LabTestKey[];
  return order
    .filter((k) => by.has(k))
    .map((k) => {
      const list = by
        .get(k)!
        .sort((a, b) => a.takenOn.getTime() - b.takenOn.getTime())
        .slice(-12);
      const points = list.map((r) => ({
        id: r.id,
        date: r.takenOn.toISOString().slice(0, 10),
        value: r.value,
        flag: labFlag(k, r.value),
        mine,
      }));
      const last = points.at(-1)!;
      const prev = points.at(-2);
      const spec: LabTestSpec = LAB_TESTS[k];
      return {
        test: k,
        label: spec.label,
        unit: spec.unit,
        range: labRangeText(k),
        points,
        latest: { date: last.date, value: last.value, flag: last.flag },
        change: prev
          ? Number((last.value - prev.value).toFixed(spec.decimals))
          : null,
      };
    });
}

/** The patient's own trends for themself (no member) or one family member. */
export async function listLabTrends(
  db: PrismaClient,
  userId: string,
  familyMemberId: string | null = null,
) {
  const member = await ownMember(db, userId, familyMemberId);
  const rows = await db.labValue.findMany({
    where: { ownerUserId: userId, familyMemberId: member },
    orderBy: { takenOn: "asc" },
    take: 500,
  });
  return trends(rows, true);
}

/** Trends for the patient of one of the doctor's visits. */
export async function labTrendsForVisit(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
) {
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, doctor: { userId: doctorUserId } },
    select: { patientUserId: true, familyMemberId: true },
  });
  if (!appt) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  const rows = await db.labValue.findMany({
    where: {
      ownerUserId: appt.patientUserId,
      familyMemberId: appt.familyMemberId,
    },
    orderBy: { takenOn: "asc" },
    take: 500,
  });
  return trends(rows, false);
}
