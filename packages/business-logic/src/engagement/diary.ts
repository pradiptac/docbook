import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getActivityConfig, ownActivitySince } from "./activity";
import { dateOnly, istDateString } from "./dates";
import { notifyUser } from "./inbox";

/**
 * Plan D1: a one-tap daily health diary and personal health goals.
 * Both belong to the account holder; caregivers come later.
 */

const DAY = 86_400_000;

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

/* ---------------- Diary ---------------- */

export const DIARY_SYMPTOMS = {
  headache: "Headache",
  fever: "Fever",
  cough: "Cough or cold",
  breathless: "Short of breath",
  chest_pain: "Chest pain",
  dizzy: "Dizzy",
  nausea: "Nausea",
  stomach: "Stomach upset",
  back_pain: "Back pain",
  joint_pain: "Joint pain",
  tired: "Very tired",
  poor_sleep: "Poor sleep",
  anxious: "Anxious",
  low_mood: "Low mood",
  poor_appetite: "Poor appetite",
} as const;
export type DiarySymptom = keyof typeof DIARY_SYMPTOMS;

/** Symptoms that need a doctor soon (the patient sees a calm "get help" note). */
export const DIARY_RED_FLAGS: DiarySymptom[] = ["chest_pain", "breathless"];

export const MOOD_LABEL = [
  "",
  "Very low",
  "Low",
  "Okay",
  "Good",
  "Great",
] as const;

export type DiaryEntryDto = {
  date: string;
  mood: number;
  energy: number | null;
  sleepHours: number | null;
  pain: number | null;
  symptoms: DiarySymptom[];
  note: string | null;
};

type DiaryRow = {
  date: Date;
  mood: number;
  energy: number | null;
  sleepHours: number | null;
  pain: number | null;
  symptoms: string[];
  note: string | null;
};

function toDiaryDto(r: DiaryRow): DiaryEntryDto {
  return {
    date: r.date.toISOString().slice(0, 10),
    mood: r.mood,
    energy: r.energy,
    sleepHours: r.sleepHours,
    pain: r.pain,
    symptoms: r.symptoms.filter((s): s is DiarySymptom => s in DIARY_SYMPTOMS),
    note: r.note,
  };
}

function intIn(
  v: unknown,
  min: number,
  max: number,
  label: string,
): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max)
    fail("VALIDATION_ERROR", `${label} should be ${min} to ${max}.`);
  return n;
}

/** Pure: days in a row with an entry, ending today (or yesterday, if today isn't logged yet). */
export function diaryStreak(dates: string[], today: string): number {
  const set = new Set(dates);
  const back = (iso: string) =>
    new Date(Date.parse(`${iso}T00:00:00Z`) - DAY).toISOString().slice(0, 10);
  let d = set.has(today) ? today : back(today);
  let n = 0;
  while (set.has(d)) {
    n += 1;
    d = back(d);
  }
  return n;
}

export type DiarySummary = {
  days: number;
  avgMood: number | null;
  maxPain: number | null;
  avgSleep: number | null;
  topSymptoms: Array<{ key: DiarySymptom; label: string; days: number }>;
  redFlags: Array<{ date: string; label: string }>;
};

/** Pure: what a run of diary entries says, for the patient's week and the doctor's brief. */
export function summariseDiary(entries: DiaryEntryDto[]): DiarySummary {
  const n = entries.length;
  const avg = (xs: number[]) =>
    xs.length
      ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10
      : null;
  const pains = entries
    .map((e) => e.pain)
    .filter((x): x is number => x != null);
  const counts = new Map<DiarySymptom, number>();
  for (const e of entries)
    for (const s of e.symptoms) counts.set(s, (counts.get(s) ?? 0) + 1);
  const redFlags: DiarySummary["redFlags"] = [];
  for (const e of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
    for (const s of e.symptoms)
      if (DIARY_RED_FLAGS.includes(s))
        redFlags.push({ date: e.date, label: DIARY_SYMPTOMS[s] });
    if (e.pain != null && e.pain >= 8)
      redFlags.push({ date: e.date, label: `Pain ${e.pain}/10` });
  }
  return {
    days: n,
    avgMood: avg(entries.map((e) => e.mood)),
    maxPain: pains.length ? Math.max(...pains) : null,
    avgSleep: avg(
      entries.map((e) => e.sleepHours).filter((x): x is number => x != null),
    ),
    topSymptoms: [...counts]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 4)
      .map(([key, days]) => ({ key, label: DIARY_SYMPTOMS[key], days })),
    redFlags: redFlags.slice(0, 5),
  };
}

/** Save today's (or yesterday's) entry; writing again the same day updates it. */
export async function saveDiaryEntry(
  db: PrismaClient,
  userId: string,
  raw: Record<string, unknown>,
  now = new Date(),
) {
  const today = istDateString(now);
  const yesterday = istDateString(now, -1);
  const date = typeof raw.date === "string" && raw.date ? raw.date : today;
  if (date !== today && date !== yesterday)
    fail("VALIDATION_ERROR", "You can fill in today or yesterday.");
  const mood = intIn(raw.mood, 1, 5, "Mood");
  if (mood == null) fail("VALIDATION_ERROR", "Pick how you feel today.");
  const energy = intIn(raw.energy, 1, 5, "Energy");
  const pain = intIn(raw.pain, 0, 10, "Pain");
  let sleepHours: number | null = null;
  if (raw.sleepHours != null && raw.sleepHours !== "") {
    const s = Number(raw.sleepHours);
    if (!Number.isFinite(s) || s < 0 || s > 16)
      fail("VALIDATION_ERROR", "Sleep should be 0 to 16 hours.");
    sleepHours = Math.round(s * 2) / 2;
  }
  const symptoms = Array.isArray(raw.symptoms)
    ? [
        ...new Set(
          raw.symptoms.filter(
            (s): s is DiarySymptom =>
              typeof s === "string" && s in DIARY_SYMPTOMS,
          ),
        ),
      ].slice(0, 8)
    : [];
  const note =
    typeof raw.note === "string" ? raw.note.trim().slice(0, 300) || null : null;
  const data = { mood, energy, pain, sleepHours, symptoms, note };
  const row = await db.healthDiaryEntry.upsert({
    where: { userId_date: { userId, date: dateOnly(date) } },
    create: { userId, date: dateOnly(date), ...data },
    update: data,
  });
  const dto = toDiaryDto(row);
  return { entry: dto, redFlag: summariseDiary([dto]).redFlags.length > 0 };
}

export async function diaryView(
  db: PrismaClient,
  userId: string,
  now = new Date(),
  opts: { entries?: number } = {},
) {
  const today = istDateString(now);
  const [rows, profile] = await Promise.all([
    db.healthDiaryEntry.findMany({
      where: { userId, date: { gte: dateOnly(istDateString(now, -89)) } },
      orderBy: { date: "desc" },
    }),
    db.patientProfile.findUnique({
      where: { userId },
      select: { diaryShared: true },
    }),
  ]);
  const entries = rows.map(toDiaryDto);
  const last7 = entries.filter((e) => e.date >= istDateString(now, -6));
  return {
    today,
    yesterday: istDateString(now, -1),
    todayEntry: entries.find((e) => e.date === today) ?? null,
    yesterdayEntry:
      entries.find((e) => e.date === istDateString(now, -1)) ?? null,
    streak: diaryStreak(
      entries.map((e) => e.date),
      today,
    ),
    week: summariseDiary(last7),
    month: summariseDiary(
      entries.filter((e) => e.date >= istDateString(now, -29)),
    ),
    entries: entries.slice(0, opts.entries ?? 30),
    shared: profile?.diaryShared ?? true,
    symptoms: Object.entries(DIARY_SYMPTOMS).map(([key, label]) => ({
      key,
      label,
    })),
  };
}
export type DiaryView = Awaited<ReturnType<typeof diaryView>>;

export async function setDiaryShared(
  db: PrismaClient,
  userId: string,
  shared: unknown,
) {
  if (typeof shared !== "boolean")
    fail("VALIDATION_ERROR", "Choose on or off.");
  const r = await db.patientProfile.updateMany({
    where: { userId },
    data: { diaryShared: shared },
  });
  if (!r.count) fail("NOT_FOUND", "Patient profile not found.", 404);
  return { shared };
}

/**
 * For the doctor's pre-visit brief: the 14 days before the visit, only when
 * the patient shares the diary. Null when there is nothing to show.
 */
export async function diaryForVisit(
  db: PrismaClient,
  patientUserId: string,
  visitAt: Date,
): Promise<DiarySummary | null> {
  const profile = await db.patientProfile.findUnique({
    where: { userId: patientUserId },
    select: { diaryShared: true },
  });
  if (!profile?.diaryShared) return null;
  const end = istDateString(visitAt);
  const rows = await db.healthDiaryEntry.findMany({
    where: {
      userId: patientUserId,
      date: { gte: dateOnly(istDateString(visitAt, -14)), lte: dateOnly(end) },
    },
  });
  if (!rows.length) return null;
  return summariseDiary(rows.map(toDiaryDto));
}

/* ---------------- Goals ---------------- */

export const GOAL_KINDS = {
  weight: { label: "Reach a healthy weight", unit: "kg" },
  bp: { label: "Keep blood pressure down", unit: "mmHg" },
  sugar: { label: "Keep fasting sugar in range", unit: "mg/dL" },
  diary: { label: "Keep a daily diary", unit: "days a week" },
  steps: { label: "Walk more steps", unit: "steps a day" },
  active: { label: "Be active every week", unit: "minutes a week" },
} as const;
export type GoalKind = keyof typeof GOAL_KINDS;

/** These need the health tracker, which an admin can switch off. */
const ACTIVITY_GOALS: GoalKind[] = ["steps", "active"];
/** A week of the steps goal counts with this many days on target. */
const STEP_DAYS_A_WEEK = 5;

const WEEKS_SHOWN = 8;

/** Pure: Monday (IST calendar) of the week holding `iso`. */
export function weekStart(iso: string): string {
  const t = Date.parse(`${iso}T00:00:00Z`);
  const dow = (new Date(t).getUTCDay() + 6) % 7; // Monday 0
  return new Date(t - dow * DAY).toISOString().slice(0, 10);
}

/** Pure: weeks met in a row, counting back from this week (this week only once it's met). */
export function weekStreak(
  metByWeek: Map<string, boolean>,
  thisWeek: string,
): number {
  let w = thisWeek;
  let n = 0;
  if (!metByWeek.get(w))
    w = new Date(Date.parse(`${w}T00:00:00Z`) - 7 * DAY)
      .toISOString()
      .slice(0, 10);
  while (metByWeek.get(w)) {
    n += 1;
    w = new Date(Date.parse(`${w}T00:00:00Z`) - 7 * DAY)
      .toISOString()
      .slice(0, 10);
  }
  return n;
}

type Reading = {
  value: number;
  value2: number | null;
  context: string | null;
  takenAt: Date;
};

/** Pure: weight progress from start to target, 0–100. */
export function weightProgress(
  start: number,
  target: number,
  current: number,
): number {
  if (start === target) return 100;
  const pct = ((start - current) / (start - target)) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export function weightReached(
  start: number,
  target: number,
  current: number,
): boolean {
  return start >= target ? current <= target + 0.2 : current >= target - 0.2;
}

function weekNeed(kind: GoalKind, target: number): number {
  if (kind === "diary" || kind === "active") return Math.round(target);
  if (kind === "steps") return STEP_DAYS_A_WEEK;
  return kind === "weight" ? 1 : 2;
}

const avgOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function validTarget(kind: GoalKind, raw: Record<string, unknown>) {
  const t = Number(raw.target);
  const t2 =
    raw.target2 == null || raw.target2 === "" ? null : Number(raw.target2);
  const range = (v: number, lo: number, hi: number, msg: string) => {
    if (!Number.isFinite(v) || v < lo || v > hi) fail("VALIDATION_ERROR", msg);
  };
  if (kind === "weight")
    range(t, 20, 250, "Target weight should be 20 to 250 kg.");
  if (kind === "bp") {
    range(t, 90, 160, "Target top number should be 90 to 160.");
    range(t2 ?? NaN, 50, 100, "Target bottom number should be 50 to 100.");
  }
  if (kind === "sugar")
    range(t, 70, 180, "Target fasting sugar should be 70 to 180 mg/dL.");
  if (kind === "steps") range(t, 1000, 40_000, "Steps a day should be 1,000 to 40,000.");
  if (kind === "active") range(t, 10, 2000, "Active minutes a week should be 10 to 2,000.");
  if (kind === "diary" && (!Number.isInteger(t) || t < 1 || t > 7))
    fail("VALIDATION_ERROR", "Choose 1 to 7 days a week.");
  return {
    target: kind === "weight" ? Math.round(t * 10) / 10 : Math.round(t),
    target2: kind === "bp" ? Math.round(t2!) : null,
  };
}

export async function createGoal(
  db: PrismaClient,
  userId: string,
  raw: Record<string, unknown>,
  now = new Date(),
) {
  const kind = String(raw.kind ?? "") as GoalKind;
  if (!(kind in GOAL_KINDS)) fail("VALIDATION_ERROR", "Choose a goal.");
  if (ACTIVITY_GOALS.includes(kind) && !(await getActivityConfig(db)).enabled) fail("VALIDATION_ERROR", "Choose a goal.");
  const { target, target2 } = validTarget(kind, raw);
  let startValue: number | null = null;
  if (kind === "weight") {
    const cur =
      raw.current == null || raw.current === "" ? null : Number(raw.current);
    if (cur != null) {
      if (!Number.isFinite(cur) || cur < 20 || cur > 350)
        fail("VALIDATION_ERROR", "Current weight should be 20 to 350 kg.");
      startValue = Math.round(cur * 10) / 10;
      await db.vitalReading.create({
        data: {
          ownerUserId: userId,
          type: "weight",
          value: startValue,
          takenAt: now,
        },
      });
    } else {
      const last = await db.vitalReading.findFirst({
        where: { ownerUserId: userId, familyMemberId: null, type: "weight" },
        orderBy: { takenAt: "desc" },
        select: { value: true },
      });
      if (!last) fail("VALIDATION_ERROR", "Enter your weight today to start.");
      startValue = last.value;
    }
    if (Math.abs(startValue - target) < 0.5)
      fail(
        "VALIDATION_ERROR",
        "You're already at that weight. Pick a different target.",
      );
  }
  try {
    const g = await db.healthGoal.create({
      data: { userId, kind, target, target2, startValue, startedAt: now },
    });
    return { id: g.id };
  } catch {
    fail(
      "GOAL_EXISTS",
      "You already have this goal. End it first to set a new one.",
      409,
    );
  }
}

export async function endGoal(
  db: PrismaClient,
  userId: string,
  id: string,
  now = new Date(),
) {
  const r = await db.healthGoal.updateMany({
    where: { id, userId, endedAt: null },
    data: { endedAt: now },
  });
  if (!r.count) fail("NOT_FOUND", "Goal not found.", 404);
  return { ok: true as const };
}

export type GoalDto = {
  id: string;
  kind: GoalKind;
  label: string;
  unit: string;
  target: number;
  targetText: string;
  currentText: string | null;
  /** 0–100 toward the target (weight), share of on-target readings, or days this week. */
  progress: number;
  onTrack: boolean;
  hint: string;
  weeks: Array<{ start: string; met: boolean }>;
  streak: number;
  startedAt: string;
  achievedAt: string | null;
  endedAt: string | null;
};

/**
 * Active goals with this week's progress, plus the last few that ended.
 * Steps and active-minutes goals are left out unless `activity` is set: app
 * versions from before the health tracker cannot draw them.
 */
export async function goalsView(
  db: PrismaClient,
  userId: string,
  now = new Date(),
  opts: { activity?: boolean } = {},
) {
  const tracker = Boolean(opts.activity) && (await getActivityConfig(db)).enabled;
  const goals = await db.healthGoal.findMany({
    where: {
      userId,
      ...(tracker ? {} : { kind: { notIn: ACTIVITY_GOALS } }),
      OR: [
        { endedAt: null },
        { endedAt: { gte: new Date(now.getTime() - 90 * DAY) } },
      ],
    },
    orderBy: [
      { endedAt: { sort: "desc", nulls: "first" } },
      { createdAt: "desc" },
    ],
    take: 10,
  });
  const today = istDateString(now);
  const thisWeek = weekStart(today);
  const weeks = Array.from({ length: WEEKS_SHOWN }, (_, i) =>
    new Date(
      Date.parse(`${thisWeek}T00:00:00Z`) - (WEEKS_SHOWN - 1 - i) * 7 * DAY,
    )
      .toISOString()
      .slice(0, 10),
  );
  const since = new Date(
    Date.parse(`${weeks[0]}T00:00:00Z`) - 330 * 60_000 - 7 * DAY,
  );
  const isActivity = (k: string) => (ACTIVITY_GOALS as string[]).includes(k);
  const needVitals = goals.some((g) => g.kind !== "diary" && !isActivity(g.kind));
  const [vitals, diary, activity] = await Promise.all([
    needVitals
      ? db.vitalReading.findMany({
          where: {
            ownerUserId: userId,
            familyMemberId: null,
            type: { in: ["weight", "bp", "sugar"] },
            takenAt: { gte: since },
          },
          orderBy: { takenAt: "asc" },
          select: {
            type: true,
            value: true,
            value2: true,
            context: true,
            takenAt: true,
          },
        })
      : Promise.resolve([]),
    goals.some((g) => g.kind === "diary")
      ? db.healthDiaryEntry.findMany({
          where: { userId, date: { gte: dateOnly(weeks[0]!) } },
          select: { date: true },
        })
      : Promise.resolve([]),
    goals.some((g) => isActivity(g.kind))
      ? ownActivitySince(db, userId, weeks[0]!, today)
      : Promise.resolve([]),
  ]);
  const byType = (t: string): Reading[] =>
    vitals.filter(
      (v) => v.type === t && (t !== "sugar" || v.context === "fasting"),
    );
  const latestWeight = await (goals.some((g) => g.kind === "weight")
    ? db.vitalReading.findFirst({
        where: { ownerUserId: userId, familyMemberId: null, type: "weight" },
        orderBy: { takenAt: "desc" },
        select: { value: true },
      })
    : Promise.resolve(null));

  const out: GoalDto[] = [];
  for (const g of goals) {
    const kind = g.kind as GoalKind;
    if (!(kind in GOAL_KINDS)) continue;
    const spec = GOAL_KINDS[kind];
    const dayOf = (d: Date) => istDateString(d);
    const days: string[] =
      kind === "diary"
        ? diary.map((d) => d.date.toISOString().slice(0, 10))
        : byType(kind).map((r) => dayOf(r.takenAt));
    const counts = new Map<string, number>();
    for (const d of days)
      counts.set(weekStart(d), (counts.get(weekStart(d)) ?? 0) + 1);
    for (const p of activity) {
      const add = kind === "steps" ? Number((p.steps ?? 0) >= g.target) : kind === "active" ? p.minutes : 0;
      if (add) counts.set(weekStart(p.date), (counts.get(weekStart(p.date)) ?? 0) + add);
    }
    const need = weekNeed(kind, g.target);
    const startWeek = weekStart(istDateString(g.startedAt));
    const met = new Map(
      weeks.map((w) => [w, w >= startWeek && (counts.get(w) ?? 0) >= need]),
    );
    let progress = 0;
    let onTrack = false;
    let currentText: string | null = null;
    let hint = "";
    let reached = false;
    const recent = byType(kind).filter(
      (r) => r.takenAt.getTime() >= now.getTime() - 7 * DAY,
    );
    if (kind === "weight") {
      const cur = latestWeight?.value ?? g.startValue ?? g.target;
      currentText = `${cur} kg`;
      progress = weightProgress(g.startValue ?? cur, g.target, cur);
      reached = weightReached(g.startValue ?? cur, g.target, cur);
      onTrack = reached || progress > 0;
      const left = Math.round(Math.abs(cur - g.target) * 10) / 10;
      hint = reached
        ? "You reached your target weight."
        : `${left} kg to go. Weigh yourself once a week.`;
    } else if (kind === "bp") {
      if (recent.length) {
        const s = Math.round(avgOf(recent.map((r) => r.value)));
        const d = Math.round(avgOf(recent.map((r) => r.value2 ?? 0)));
        currentText = `${s}/${d} mmHg (7-day average)`;
        onTrack = s <= g.target && d <= (g.target2 ?? 200);
        reached = onTrack && recent.length >= 4;
      }
      progress = recent.length
        ? Math.round(
            (recent.filter(
              (r) =>
                r.value <= g.target && (r.value2 ?? 0) <= (g.target2 ?? 200),
            ).length /
              recent.length) *
              100,
          )
        : 0;
      hint = recent.length
        ? `${progress}% of this week's readings on target.`
        : "Check your BP at least twice this week.";
    } else if (kind === "sugar") {
      if (recent.length) {
        const a = Math.round(avgOf(recent.map((r) => r.value)));
        currentText = `${a} mg/dL fasting (7-day average)`;
        onTrack = a <= g.target;
        reached = onTrack && recent.length >= 3;
      }
      progress = recent.length
        ? Math.round(
            (recent.filter((r) => r.value <= g.target).length / recent.length) *
              100,
          )
        : 0;
      hint = recent.length
        ? `${progress}% of this week's fasting readings on target.`
        : "Log a fasting sugar reading twice this week.";
    } else if (kind === "steps" || kind === "active") {
      const n = counts.get(thisWeek) ?? 0;
      const left = need - n;
      progress = Math.min(100, Math.round((n / need) * 100));
      onTrack = n >= need;
      if (kind === "steps") {
        const s = activity.find((p) => p.date === today)?.steps ?? 0;
        currentText = `${s.toLocaleString("en-IN")} steps today · ${n} of ${need} days on target`;
        hint = onTrack ? "This week's done. Keep it going." : `${left} more day${left === 1 ? "" : "s"} on target this week.`;
      } else {
        currentText = `${n} of ${need} minutes this week`;
        hint = onTrack ? "This week's done. Keep it going." : `${left} more minute${left === 1 ? "" : "s"} this week.`;
      }
    } else {
      const n = counts.get(thisWeek) ?? 0;
      currentText = `${n} of ${need} days this week`;
      progress = Math.min(100, Math.round((n / need) * 100));
      onTrack = n >= need;
      hint = onTrack
        ? "This week's done. Keep it going."
        : `${need - n} more day${need - n === 1 ? "" : "s"} this week.`;
    }
    let achievedAt = g.achievedAt;
    if (reached && !achievedAt && !g.endedAt && kind !== "diary" && !isActivity(kind)) {
      achievedAt = now;
      const won = await db.healthGoal.updateMany({
        where: { id: g.id, achievedAt: null },
        data: { achievedAt: now },
      });
      if (won.count)
        await notifyUser(
          db,
          {
            userId,
            kind: "appointment",
            title: "Goal reached",
            body: `${spec.label}: you hit your target. Well done.`,
            href: "/patient/goals",
          },
          { now, push: true },
        ).catch(() => undefined);
    }
    out.push({
      id: g.id,
      kind,
      label: spec.label,
      unit: spec.unit,
      target: g.target,
      targetText:
        kind === "bp"
          ? `Under ${g.target}/${g.target2} mmHg`
          : kind === "sugar"
            ? `Fasting under ${g.target} mg/dL`
            : kind === "weight"
              ? `${g.target} kg (from ${g.startValue} kg)`
              : kind === "steps"
                ? `${g.target.toLocaleString("en-IN")} steps a day`
                : kind === "active"
                  ? `${g.target} minutes a week`
                  : `${g.target} days a week`,
      currentText,
      progress,
      onTrack,
      hint,
      weeks: weeks.map((w) => ({ start: w, met: met.get(w) ?? false })),
      streak: weekStreak(met, thisWeek),
      startedAt: g.startedAt.toISOString(),
      achievedAt: achievedAt?.toISOString() ?? null,
      endedAt: g.endedAt?.toISOString() ?? null,
    });
  }
  return {
    active: out.filter((g) => !g.endedAt),
    ended: out.filter((g) => g.endedAt).slice(0, 4),
    kinds: (Object.keys(GOAL_KINDS) as GoalKind[]).filter((k) => tracker || !isActivity(k)).map((k) => ({
      kind: k,
      label: GOAL_KINDS[k].label,
      taken: out.some((g) => g.kind === k && !g.endedAt),
    })),
  };
}
export type GoalsView = Awaited<ReturnType<typeof goalsView>>;

/** For the patient home: is today's diary done, the streak, and up to two active goals. */
export async function todayHealth(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const [recent, goals] = await Promise.all([
    db.healthDiaryEntry.findMany({
      where: { userId, date: { gte: dateOnly(istDateString(now, -60)) } },
      select: { date: true },
    }),
    goalsView(db, userId, now, { activity: true }),
  ]);
  const days = recent.map((r) => r.date.toISOString().slice(0, 10));
  const today = istDateString(now);
  return {
    loggedToday: days.includes(today),
    streak: diaryStreak(days, today),
    goals: goals.active.slice(0, 2),
    hasAnyGoal: goals.active.length > 0,
  };
}
export type TodayHealth = Awaited<ReturnType<typeof todayHealth>>;
