import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { formatIstDate } from "../utils/date-format";
import { istDateString, istMinuteOfDay } from "./dates";
import { notifyUser } from "./inbox";

/**
 * Health programmes: the doctor sets targets (sugar, blood pressure, weight,
 * TSH), the patient logs readings at home, and both see how often readings
 * are on target. Readings are the patient's vitals and lab values.
 */

export const PROGRAM_KINDS = {
  diabetes: {
    label: "Diabetes care",
    logs: "blood sugar",
    defaults: { fastingMax: 130, afterMealMax: 180 },
    logEveryDays: 1,
  },
  hypertension: {
    label: "Blood pressure care",
    logs: "blood pressure",
    defaults: { sysMax: 130, diaMax: 80 },
    logEveryDays: 1,
  },
  weight: {
    label: "Weight plan",
    logs: "weight",
    defaults: { targetKg: 70 },
    logEveryDays: 7,
  },
  thyroid: {
    label: "Thyroid care",
    logs: "TSH result",
    defaults: { tshMin: 0.4, tshMax: 4 },
    logEveryDays: 42,
  },
  pregnancy: {
    label: "Pregnancy care",
    logs: "blood pressure and weight",
    defaults: { sysMax: 140, diaMax: 90 },
    logEveryDays: 7,
  },
} as const;
export type ProgramKind = keyof typeof PROGRAM_KINDS;

/** Allowed values for each target field. */
const TARGET_BOUNDS: Record<string, [number, number]> = {
  fastingMax: [70, 250],
  afterMealMax: [100, 350],
  sysMax: [90, 200],
  diaMax: [50, 120],
  targetKg: [2, 250],
  tshMin: [0, 10],
  tshMax: [0.5, 20],
};

export type ProgramTargets = Partial<
  Record<keyof typeof TARGET_BOUNDS, number>
>;

export type MetricProgress = {
  /** sugar_fasting | sugar_after_meal | bp | weight | tsh */
  metric: string;
  label: string;
  target: string;
  /** Last 30 days. */
  readings: number;
  inTarget: number;
  inTargetPct: number | null;
  last: { at: string; text: string; ok: boolean | null } | null;
  points: number[];
};

export type ProgramDto = {
  id: string;
  kind: ProgramKind;
  label: string;
  logs: string;
  targets: ProgramTargets;
  logEveryDays: number;
  note: string | null;
  startDate: string;
  doctorName: string;
  patientName: string;
  familyMemberId: string | null;
  metrics: MetricProgress[];
  lastLoggedAt: string | null;
  /** Due to log now (nothing logged within logEveryDays). */
  due: boolean;
  /** on_track | off_target | not_logging | new */
  status: "on_track" | "off_target" | "not_logging" | "new";
};

const DAY = 86400_000;

export function cleanTargets(kind: ProgramKind, raw: unknown): ProgramTargets {
  const base = { ...PROGRAM_KINDS[kind].defaults } as ProgramTargets;
  const src =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  for (const key of Object.keys(base) as Array<keyof ProgramTargets>) {
    if (src[key] == null || src[key] === "") continue;
    const n = Number(src[key]);
    const [lo, hi] = TARGET_BOUNDS[key]!;
    if (!Number.isFinite(n) || n < lo || n > hi) {
      throw new AuthorizationError(
        "VALIDATION_ERROR",
        `Target ${key} must be between ${lo} and ${hi}.`,
        400,
      );
    }
    base[key] = n;
  }
  if (
    base.tshMin != null &&
    base.tshMax != null &&
    base.tshMin >= base.tshMax
  ) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The TSH range is upside down.",
      400,
    );
  }
  return base;
}

type Vital = {
  type: string;
  value: number;
  value2: number | null;
  context: string | null;
  takenAt: Date;
};
type Lab = { test: string; value: number; takenOn: Date };

/** Progress for each thing the programme tracks, from readings since `since`. */
export function programMetrics(
  kind: ProgramKind,
  t: ProgramTargets,
  vitals: Vital[],
  labs: Lab[],
  now: Date,
): MetricProgress[] {
  const from = now.getTime() - 30 * DAY;
  const recent = vitals
    .filter((v) => v.takenAt.getTime() >= from)
    .sort((a, b) => a.takenAt.getTime() - b.takenAt.getTime());
  const make = (
    metric: string,
    label: string,
    target: string,
    rows: Array<{ at: Date; text: string; ok: boolean | null; y: number }>,
  ): MetricProgress => {
    const scored = rows.filter((r) => r.ok != null);
    const inTarget = scored.filter((r) => r.ok).length;
    const last = rows.at(-1);
    return {
      metric,
      label,
      target,
      readings: rows.length,
      inTarget,
      inTargetPct: scored.length
        ? Math.round((inTarget / scored.length) * 100)
        : null,
      last: last
        ? { at: last.at.toISOString(), text: last.text, ok: last.ok }
        : null,
      points: rows.slice(-20).map((r) => r.y),
    };
  };
  const bp = () =>
    make(
      "bp",
      "Blood pressure",
      `below ${t.sysMax}/${t.diaMax}`,
      recent
        .filter((v) => v.type === "bp")
        .map((v) => ({
          at: v.takenAt,
          text: `${v.value}/${v.value2 ?? "?"}`,
          ok: v.value <= t.sysMax! && (v.value2 ?? 0) <= t.diaMax!,
          y: v.value,
        })),
    );
  const weightRows = () =>
    recent
      .filter((v) => v.type === "weight")
      .map((v) => ({
        at: v.takenAt,
        text: `${v.value} kg`,
        ok: null,
        y: v.value,
      }));

  switch (kind) {
    case "diabetes": {
      const sugar = recent.filter((v) => v.type === "sugar");
      const fasting = sugar.filter((v) => v.context === "fasting");
      const after = sugar.filter((v) => v.context !== "fasting");
      return [
        make(
          "sugar_fasting",
          "Fasting sugar",
          `up to ${t.fastingMax} mg/dL`,
          fasting.map((v) => ({
            at: v.takenAt,
            text: `${v.value} mg/dL`,
            ok: v.value <= t.fastingMax!,
            y: v.value,
          })),
        ),
        make(
          "sugar_after_meal",
          "Sugar after meals",
          `up to ${t.afterMealMax} mg/dL`,
          after.map((v) => ({
            at: v.takenAt,
            text: `${v.value} mg/dL`,
            ok: v.value <= t.afterMealMax!,
            y: v.value,
          })),
        ),
      ];
    }
    case "hypertension":
      return [bp()];
    case "pregnancy":
      return [bp(), make("weight", "Weight", "log weekly", weightRows())];
    case "weight": {
      const rows = weightRows();
      const m = make("weight", "Weight", `${t.targetKg} kg`, rows);
      const first = rows[0];
      const last = rows.at(-1);
      if (first && last && t.targetKg != null) {
        // "On target" = moving toward the goal (or within 1 kg of it).
        const ok =
          Math.abs(last.y - t.targetKg) <= 1 ||
          Math.abs(last.y - t.targetKg) < Math.abs(first.y - t.targetKg);
        m.last = { ...m.last!, ok };
      }
      return [m];
    }
    case "thyroid":
      return [
        make(
          "tsh",
          "TSH",
          `${t.tshMin}–${t.tshMax} mIU/L`,
          labs
            .filter((l) => l.test === "tsh")
            .sort((a, b) => a.takenOn.getTime() - b.takenOn.getTime())
            .slice(-12)
            .map((l) => ({
              at: l.takenOn,
              text: `${l.value} mIU/L`,
              ok: l.value >= t.tshMin! && l.value <= t.tshMax!,
              y: l.value,
            })),
        ),
      ];
  }
}

type ProgramRow = Prisma.HealthProgramGetPayload<object>;

async function buildDtos(
  db: PrismaClient,
  rows: ProgramRow[],
  now: Date,
): Promise<ProgramDto[]> {
  if (!rows.length) return [];
  const doctorIds = [...new Set(rows.map((r) => r.doctorProfileId))];
  const userIds = [...new Set(rows.map((r) => r.patientUserId))];
  const memberIds = rows
    .map((r) => r.familyMemberId)
    .filter((x): x is string => Boolean(x));
  const [doctors, users, members, vitals, labs] = await Promise.all([
    db.doctorProfile.findMany({
      where: { id: { in: doctorIds } },
      select: { id: true, displayName: true, user: { select: { name: true } } },
    }),
    db.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true },
    }),
    db.patientFamilyMember.findMany({
      where: { id: { in: memberIds } },
      select: { id: true, fullName: true },
    }),
    db.vitalReading.findMany({
      where: {
        ownerUserId: { in: userIds },
        type: { in: ["bp", "sugar", "weight"] },
        takenAt: { gte: new Date(now.getTime() - 60 * DAY) },
      },
      select: {
        ownerUserId: true,
        familyMemberId: true,
        type: true,
        value: true,
        value2: true,
        context: true,
        takenAt: true,
      },
    }),
    db.labValue.findMany({
      where: { ownerUserId: { in: userIds }, test: "tsh" },
      select: {
        ownerUserId: true,
        familyMemberId: true,
        test: true,
        value: true,
        takenOn: true,
      },
    }),
  ]);
  const docName = new Map(
    doctors.map((d) => [d.id, d.displayName?.trim() || d.user.name]),
  );
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const memberName = new Map(members.map((m) => [m.id, m.fullName]));
  return rows.map((p) => {
    const kind = p.kind as ProgramKind;
    const spec = PROGRAM_KINDS[kind];
    const t = p.targetsJson as ProgramTargets;
    const start = p.startDate.getTime();
    const mine = <
      T extends { ownerUserId: string; familyMemberId: string | null },
    >(
      x: T,
    ) =>
      x.ownerUserId === p.patientUserId &&
      x.familyMemberId === p.familyMemberId;
    const v = vitals.filter(mine);
    const l = labs.filter(mine);
    const metrics = programMetrics(kind, t, v, l, now);
    const relevant =
      kind === "thyroid"
        ? l.map((x) => x.takenOn)
        : v
            .filter((x) =>
              kind === "diabetes"
                ? x.type === "sugar"
                : kind === "weight"
                  ? x.type === "weight"
                  : x.type === "bp" || x.type === "weight",
            )
            .map((x) => x.takenAt);
    const lastLogged =
      relevant
        .filter((d) => d.getTime() >= start - DAY)
        .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
    const sinceMs = now.getTime() - (lastLogged?.getTime() ?? start);
    // Nothing logged since the start counts as due straight away.
    const due = !lastLogged || sinceMs >= p.logEveryDays * DAY;
    const scored = metrics.filter((m) => m.inTargetPct != null);
    const pct = scored.length
      ? Math.min(...scored.map((m) => m.inTargetPct!))
      : null;
    const status: ProgramDto["status"] = !lastLogged
      ? now.getTime() - start > 2 * p.logEveryDays * DAY
        ? "not_logging"
        : "new"
      : sinceMs > 2 * p.logEveryDays * DAY
        ? "not_logging"
        : pct != null && pct < 50
          ? "off_target"
          : metrics.some((m) => m.last?.ok === false) && pct == null
            ? "off_target"
            : "on_track";
    return {
      id: p.id,
      kind,
      label: spec.label,
      logs: spec.logs,
      targets: t,
      logEveryDays: p.logEveryDays,
      note: p.note,
      startDate: p.startDate.toISOString().slice(0, 10),
      doctorName: docName.get(p.doctorProfileId) ?? "Your doctor",
      patientName:
        (p.familyMemberId
          ? memberName.get(p.familyMemberId)
          : userName.get(p.patientUserId)) ?? "Patient",
      familyMemberId: p.familyMemberId,
      metrics,
      lastLoggedAt: lastLogged?.toISOString() ?? null,
      due,
      status,
    };
  });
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
      doctorProfileId: true,
      patientUserId: true,
      familyMemberId: true,
    },
  });
  if (!appt) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  return appt;
}

/** Start (or update the targets of) a programme for the patient of one of the doctor's visits. */
export async function startProgram(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
  input: {
    kind?: unknown;
    targets?: unknown;
    logEveryDays?: unknown;
    note?: unknown;
  },
  now = new Date(),
): Promise<ProgramDto> {
  const appt = await doctorVisit(db, doctorUserId, appointmentId);
  const kind = String(input.kind ?? "") as ProgramKind;
  if (!(kind in PROGRAM_KINDS))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Choose a programme.",
      400,
    );
  const targets = cleanTargets(kind, input.targets);
  const every =
    input.logEveryDays == null || input.logEveryDays === ""
      ? PROGRAM_KINDS[kind].logEveryDays
      : Number(input.logEveryDays);
  if (!Number.isInteger(every) || every < 1 || every > 90) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Log every 1 to 90 days.",
      400,
    );
  }
  const note =
    typeof input.note === "string"
      ? input.note.trim().slice(0, 300) || null
      : null;
  const existing = await db.healthProgram.findFirst({
    where: {
      doctorProfileId: appt.doctorProfileId,
      patientUserId: appt.patientUserId,
      familyMemberId: appt.familyMemberId,
      kind,
      endedAt: null,
    },
  });
  const row = existing
    ? await db.healthProgram.update({
        where: { id: existing.id },
        data: {
          targetsJson: targets as Prisma.InputJsonValue,
          logEveryDays: every,
          note,
        },
      })
    : await db.healthProgram.create({
        data: {
          doctorProfileId: appt.doctorProfileId,
          patientUserId: appt.patientUserId,
          familyMemberId: appt.familyMemberId,
          appointmentId: appt.id,
          kind,
          targetsJson: targets as Prisma.InputJsonValue,
          logEveryDays: every,
          note,
          startDate: new Date(`${istDateString(now)}T00:00:00Z`),
        },
      });
  const [dto] = await buildDtos(db, [row], now);
  if (!existing) {
    await notifyUser(
      db,
      {
        userId: appt.patientUserId,
        kind: "health",
        title: `${dto!.doctorName} started ${dto!.label.toLowerCase()} for ${dto!.patientName}`,
        body: `Log ${dto!.logs} ${every === 1 ? "every day" : `every ${every} days`}. You'll both see how often it is on target.`,
        href: "/patient/programs",
      },
      { now },
    ).catch(() => undefined);
  }
  return dto!;
}

export async function endProgram(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  now = new Date(),
) {
  const p = await db.healthProgram.findFirst({
    where: {
      id,
      endedAt: null,
      doctorProfileId: { in: await myDoctorIds(db, doctorUserId) },
    },
  });
  if (!p)
    throw new AuthorizationError("NOT_FOUND", "Programme not found.", 404);
  await db.healthProgram.update({ where: { id }, data: { endedAt: now } });
  return { ok: true as const };
}

async function myDoctorIds(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  return d ? [d.id] : [];
}

/** Active programmes for the patient (and family) of a visit, from any doctor. */
export async function programsForVisit(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
  now = new Date(),
) {
  const appt = await doctorVisit(db, doctorUserId, appointmentId);
  const rows = await db.healthProgram.findMany({
    where: {
      patientUserId: appt.patientUserId,
      familyMemberId: appt.familyMemberId,
      endedAt: null,
    },
    orderBy: { createdAt: "asc" },
  });
  return buildDtos(db, rows, now);
}

export async function listPatientPrograms(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const rows = await db.healthProgram.findMany({
    where: { patientUserId: userId, endedAt: null },
    orderBy: { createdAt: "asc" },
  });
  return buildDtos(db, rows, now);
}

/** Everyone on one of the doctor's programmes, those needing attention first. */
export async function listDoctorPrograms(
  db: PrismaClient,
  doctorUserId: string,
  now = new Date(),
  take = 300,
) {
  const ids = await myDoctorIds(db, doctorUserId);
  const rows = await db.healthProgram.findMany({
    where: { doctorProfileId: { in: ids }, endedAt: null },
    orderBy: { createdAt: "desc" },
    take,
  });
  const dtos = await buildDtos(db, rows, now);
  const rank = { off_target: 0, not_logging: 1, new: 2, on_track: 3 };
  const withVisit = dtos.map((d) => ({
    ...d,
    appointmentId: rows.find((r) => r.id === d.id)?.appointmentId ?? null,
  }));
  return withVisit.sort((a, b) => rank[a.status] - rank[b.status]);
}

/** Sweep: once a day after 9 am IST, remind patients whose programme is due a reading. */
export async function sendProgramNudges(
  db: PrismaClient,
  now = new Date(),
): Promise<{ programNudges: number }> {
  if (istMinuteOfDay(now) < 9 * 60) return { programNudges: 0 };
  const todayStart = new Date(`${istDateString(now)}T00:00:00+05:30`);
  const rows = await db.healthProgram.findMany({
    where: {
      endedAt: null,
      OR: [{ lastNudgedAt: null }, { lastNudgedAt: { lt: todayStart } }],
    },
    take: 500,
  });
  const dtos = await buildDtos(db, rows, now);
  let sent = 0;
  for (const p of dtos) {
    if (!p.due) continue;
    const row = rows.find((r) => r.id === p.id)!;
    // Don't nag more often than the logging interval.
    if (
      row.lastNudgedAt &&
      now.getTime() - row.lastNudgedAt.getTime() <
        p.logEveryDays * DAY - 3600_000
    )
      continue;
    await notifyUser(
      db,
      {
        userId: row.patientUserId,
        kind: "health",
        title: `Time to log ${p.logs}`,
        body: `${p.label} for ${p.patientName}${p.lastLoggedAt ? `. Last reading ${formatIstDate(p.lastLoggedAt)}` : ""}. It takes a few seconds.`,
        href: "/patient/programs",
      },
      { now },
    );
    await db.healthProgram.update({
      where: { id: p.id },
      data: { lastNudgedAt: now },
    });
    sent += 1;
  }
  return { programNudges: sent };
}
