import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import {
  WHO_LMS,
  type GrowthMeasure,
  type GrowthSex,
  type Lms,
} from "./who-growth-data";
import { vaccineSubject } from "./vaccines";

/**
 * Plan F1: child growth (WHO curves), developmental milestones and the IAP
 * vaccine plan on one page. Everything here is tracking, not diagnosis: any
 * flag points the family to their own doctor.
 */

const DAY = 86_400_000;
const MONTH_DAYS = 30.4375;
/** Children only. */
const MAX_AGE_MONTHS = 18 * 12;

export type ChildSex = "female" | "male";
export const CHILD_SEXES: ChildSex[] = ["female", "male"];

export const GROWTH_MEASURES: GrowthMeasure[] = ["weight", "height", "head"];

/** Sensible limits so a typo (75 kg for a baby, 7 cm tall) is caught. */
export const GROWTH_LIMITS: Record<
  GrowthMeasure,
  { min: number; max: number; unit: string }
> = {
  weight: { min: 0.5, max: 150, unit: "kg" },
  height: { min: 30, max: 220, unit: "cm" },
  head: { min: 25, max: 65, unit: "cm" },
};

/** The lines drawn on WHO charts: 3rd, 15th, 50th, 85th and 97th percentile. */
export const CHART_PERCENTILES = [
  { p: 3, z: -1.881 },
  { p: 15, z: -1.036 },
  { p: 50, z: 0 },
  { p: 85, z: 1.036 },
  { p: 97, z: 1.881 },
] as const;

function curveSex(sex: ChildSex): GrowthSex {
  return sex === "male" ? "boys" : "girls";
}

export function ageInMonths(dob: Date, on: Date): number {
  return (on.getTime() - dob.getTime()) / (MONTH_DAYS * DAY);
}

/** WHO tables cover weight and head size to 5 years and height to 19 years. */
export function measureMaxMonths(measure: GrowthMeasure): number {
  return WHO_LMS.boys[measure].length - 1;
}

/** L, M and S at an age in months, read between the monthly rows. */
export function lmsAt(
  sex: ChildSex,
  measure: GrowthMeasure,
  months: number,
): Lms | null {
  const table = WHO_LMS[curveSex(sex)][measure];
  if (months < 0 || months > table.length - 1) return null;
  const lo = Math.floor(months);
  const hi = Math.min(lo + 1, table.length - 1);
  const f = months - lo;
  const a = table[lo]!;
  const b = table[hi]!;
  return [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f,
  ];
}

/** The measurement that sits at a z-score on the curve. */
export function valueAtZ([l, m, s]: Lms, z: number): number {
  if (l === 0) return m * Math.exp(s * z);
  return m * Math.pow(1 + l * s * z, 1 / l);
}

/**
 * z-score by the WHO LMS method, with WHO's own correction beyond ±3 SD
 * (the curve's tail is stretched linearly there, so very high or low values
 * do not run away).
 */
export function zScore(value: number, lms: Lms): number {
  const [l, m, s] = lms;
  const z =
    l === 0 ? Math.log(value / m) / s : (Math.pow(value / m, l) - 1) / (l * s);
  if (z > 3) {
    const sd3 = valueAtZ(lms, 3);
    const sd23 = sd3 - valueAtZ(lms, 2);
    return 3 + (value - sd3) / sd23;
  }
  if (z < -3) {
    const sd3 = valueAtZ(lms, -3);
    const sd23 = valueAtZ(lms, -2) - sd3;
    return -3 + (value - sd3) / sd23;
  }
  return z;
}

/** Normal distribution: share of children below this z-score, as a percentile. */
export function percentileFromZ(z: number): number {
  // Abramowitz & Stegun 7.1.26
  const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2));
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t *
      Math.exp(-(z * z) / 2);
  const cdf = z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
  return Math.min(99.9, Math.max(0.1, Math.round(cdf * 1000) / 10));
}

const MEASURE_WORDS: Record<
  GrowthMeasure,
  { name: string; low: string; high: string | null }
> = {
  weight: {
    name: "Weight",
    low: "lighter than most children of the same age",
    high: "heavier than most children of the same age",
  },
  height: {
    name: "Height",
    low: "shorter than most children of the same age",
    high: null,
  },
  head: {
    name: "Head size",
    low: "smaller than most children of the same age",
    high: "bigger than most children of the same age",
  },
};

/** Two major chart lines apart is about 1.33 SD. */
const DRIFT_Z = 1.33;

export type GrowthFlag = { tone: "watch" | "info"; text: string };
export type GrowthPoint = {
  on: string;
  months: number;
  value: number;
  z: number;
  percentile: number;
  source: string;
};

/**
 * Plain messages for one measure. A value far outside the usual range, or a
 * child whose line has moved across two chart lines within a year, is worth
 * showing to the doctor. Nothing here names a condition.
 */
export function growthFlags(
  measure: GrowthMeasure,
  points: GrowthPoint[],
  name: string,
): GrowthFlag[] {
  if (!points.length) return [];
  const words = MEASURE_WORDS[measure];
  const last = points[points.length - 1]!;
  const flags: GrowthFlag[] = [];
  if (last.z < -2) {
    flags.push({
      tone: "watch",
      text: `${name} is ${words.low}. Worth showing this chart to your doctor.`,
    });
  } else if (last.z > 2 && words.high) {
    flags.push({
      tone: "watch",
      text: `${name} is ${words.high}. Worth showing this chart to your doctor.`,
    });
  } else if (last.z > 2) {
    flags.push({
      tone: "info",
      text: `${name} is taller than most children of the same age.`,
    });
  }
  // Compare with the earliest reading 2–12 months before the latest.
  const base = points.find(
    (p) => last.months - p.months >= 2 && last.months - p.months <= 12,
  );
  if (base) {
    const dz = last.z - base.z;
    const since = base.on.split("-").reverse().join("/");
    if (dz <= -DRIFT_Z) {
      flags.push({
        tone: "watch",
        text: `${words.name} has dropped across two chart lines since ${since}. Worth asking your doctor at the next visit.`,
      });
    } else if (dz >= DRIFT_Z && measure !== "height") {
      flags.push({
        tone: "watch",
        text: `${words.name} has gone up across two chart lines since ${since}. Worth asking your doctor at the next visit.`,
      });
    }
  }
  return flags;
}

/** Chart window: 0–2 years for babies, 0–5 years to age five, then height only to 19. */
export function chartWindow(
  measure: GrowthMeasure,
  months: number,
): [number, number] | null {
  const max = measureMaxMonths(measure);
  if (months > max + 1) return null;
  if (months <= 24) return [0, 24];
  if (months <= 60) return [0, 60];
  return [60, Math.min(max, Math.max(120, Math.ceil((months + 24) / 12) * 12))];
}

export function chartCurves(
  sex: ChildSex,
  measure: GrowthMeasure,
  [from, to]: [number, number],
) {
  const step = to - from > 60 ? 3 : 1;
  const ages: number[] = [];
  for (let a = from; a <= to; a += step) ages.push(a);
  if (ages[ages.length - 1] !== to) ages.push(to);
  return CHART_PERCENTILES.map(({ p, z }) => ({
    p,
    points: ages.map(
      (a) =>
        [a, Math.round(valueAtZ(lmsAt(sex, measure, a)!, z) * 100) / 100] as [
          number,
          number,
        ],
    ),
  }));
}

// ── Milestones ──────────────────────────────────────────────────────────────

export type MilestoneDomain = "social" | "talk" | "move" | "think";

/**
 * Things most children do by each age, in plain words. A child who has not
 * done one yet three months after the checkpoint is worth mentioning to the
 * doctor; children vary and the doctor has the final word.
 */
export const MILESTONES: {
  key: string;
  months: number;
  domain: MilestoneDomain;
  label: string;
}[] = [
  {
    key: "m2_smile",
    months: 2,
    domain: "social",
    label: "Smiles back when you smile or talk",
  },
  {
    key: "m2_face",
    months: 2,
    domain: "think",
    label: "Watches your face as you move",
  },
  {
    key: "m2_coo",
    months: 2,
    domain: "talk",
    label: "Makes soft cooing sounds",
  },
  {
    key: "m2_head",
    months: 2,
    domain: "move",
    label: "Lifts the head a little when lying on the tummy",
  },
  { key: "m4_laugh", months: 4, domain: "social", label: "Laughs or chuckles" },
  {
    key: "m4_steady",
    months: 4,
    domain: "move",
    label: "Holds the head steady when held upright",
  },
  {
    key: "m4_reach",
    months: 4,
    domain: "think",
    label: "Reaches for a toy held nearby",
  },
  {
    key: "m4_sounds",
    months: 4,
    domain: "talk",
    label: "Makes sounds back when you talk",
  },
  {
    key: "m6_roll",
    months: 6,
    domain: "move",
    label: "Rolls over from tummy to back",
  },
  {
    key: "m6_faces",
    months: 6,
    domain: "social",
    label: "Knows familiar people",
  },
  {
    key: "m6_babble",
    months: 6,
    domain: "talk",
    label: "Takes turns making sounds with you",
  },
  {
    key: "m6_mouth",
    months: 6,
    domain: "think",
    label: "Puts things in the mouth to explore them",
  },
  { key: "m9_sit", months: 9, domain: "move", label: "Sits without support" },
  {
    key: "m9_name",
    months: 9,
    domain: "talk",
    label: "Turns when you call their name",
  },
  {
    key: "m9_hands",
    months: 9,
    domain: "think",
    label: "Moves things from one hand to the other",
  },
  {
    key: "m9_shy",
    months: 9,
    domain: "social",
    label: "Is shy or clingy with strangers",
  },
  { key: "m12_stand", months: 12, domain: "move", label: "Pulls up to stand" },
  { key: "m12_wave", months: 12, domain: "social", label: "Waves bye-bye" },
  {
    key: "m12_mama",
    months: 12,
    domain: "talk",
    label: "Calls a parent “mama”, “dada” or a similar name",
  },
  {
    key: "m12_pinch",
    months: 12,
    domain: "think",
    label: "Picks up small things between thumb and finger",
  },
  {
    key: "m18_walk",
    months: 18,
    domain: "move",
    label: "Walks without holding on",
  },
  {
    key: "m18_words",
    months: 18,
    domain: "talk",
    label: "Says three or more words besides “mama” and “dada”",
  },
  {
    key: "m18_point",
    months: 18,
    domain: "social",
    label: "Points to show you something interesting",
  },
  {
    key: "m18_spoon",
    months: 18,
    domain: "think",
    label: "Tries to eat with a spoon",
  },
  { key: "m24_kick", months: 24, domain: "move", label: "Kicks a ball" },
  {
    key: "m24_two",
    months: 24,
    domain: "talk",
    label: "Puts two words together, like “more milk”",
  },
  {
    key: "m24_book",
    months: 24,
    domain: "think",
    label: "Points to pictures in a book when you name them",
  },
  {
    key: "m24_notice",
    months: 24,
    domain: "social",
    label: "Notices when someone is hurt or upset",
  },
  {
    key: "m36_talk",
    months: 36,
    domain: "talk",
    label: "Talks in short sentences others mostly understand",
  },
  {
    key: "m36_dress",
    months: 36,
    domain: "think",
    label: "Puts on some clothes by themselves",
  },
  {
    key: "m36_play",
    months: 36,
    domain: "social",
    label: "Plays alongside or with other children",
  },
  {
    key: "m36_climb",
    months: 36,
    domain: "move",
    label: "Climbs stairs with some help",
  },
  {
    key: "m48_story",
    months: 48,
    domain: "talk",
    label: "Tells you about their day or a short story",
  },
  {
    key: "m48_catch",
    months: 48,
    domain: "move",
    label: "Catches a large ball most of the time",
  },
  {
    key: "m48_colours",
    months: 48,
    domain: "think",
    label: "Names a few colours",
  },
  {
    key: "m48_pretend",
    months: 48,
    domain: "social",
    label: "Pretends during play, like being a teacher or a doctor",
  },
  { key: "m60_hop", months: 60, domain: "move", label: "Hops on one foot" },
  { key: "m60_count", months: 60, domain: "think", label: "Counts to ten" },
  {
    key: "m60_rules",
    months: 60,
    domain: "social",
    label: "Follows the rules of simple games",
  },
  {
    key: "m60_letters",
    months: 60,
    domain: "talk",
    label: "Writes a few letters, like those in their name",
  },
];

const MILESTONE_KEYS = new Set(MILESTONES.map((m) => m.key));
/** Months after the checkpoint before a missing milestone is pointed out. */
export const MILESTONE_GRACE_MONTHS = 3;

export type MilestoneState = "done" | "not_yet" | "now" | "later";

export function milestoneState(
  months: number,
  ageMonths: number,
  checked: boolean,
): MilestoneState {
  if (checked) return "done";
  if (ageMonths >= months + MILESTONE_GRACE_MONTHS) return "not_yet";
  if (ageMonths >= months - 1) return "now";
  return "later";
}

// ── Building one child's page ──────────────────────────────────────────────

type MemberRow = {
  id: string;
  fullName: string;
  relationship: string;
  dateOfBirth: Date | null;
  sex: string | null;
  patientProfile: { userId: string };
};

const MEMBER_SELECT = {
  id: true,
  fullName: true,
  relationship: true,
  dateOfBirth: true,
  sex: true,
  patientProfile: { select: { userId: true } },
} as const;

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function ageText(months: number) {
  if (months < 1) return `${Math.max(0, Math.floor(months * 4.35))} weeks`;
  if (months < 24) return `${Math.floor(months)} months`;
  const y = Math.floor(months / 12);
  const m = Math.floor(months % 12);
  return m && y < 6 ? `${y} years ${m} months` : `${y} years`;
}

function isChild(m: { dateOfBirth: Date | null }, now: Date) {
  return (
    !!m.dateOfBirth &&
    ageInMonths(m.dateOfBirth, now) < MAX_AGE_MONTHS &&
    m.dateOfBirth.getTime() <= now.getTime()
  );
}

async function buildChild(db: PrismaClient, member: MemberRow, now: Date) {
  const dob = member.dateOfBirth!;
  const months = ageInMonths(dob, now);
  const sex = CHILD_SEXES.includes(member.sex as ChildSex)
    ? (member.sex as ChildSex)
    : null;
  const [rows, checks, doses] = await Promise.all([
    db.growthMeasurement.findMany({
      where: { familyMemberId: member.id },
      orderBy: [{ measuredOn: "asc" }, { createdAt: "asc" }],
      take: 400,
    }),
    db.milestoneCheck.findMany({ where: { familyMemberId: member.id } }),
    db.vaccineDose.findMany({
      where: { userId: member.patientProfile.userId, subjectKey: member.id },
    }),
  ]);
  const first = member.fullName.split(" ")[0] || member.fullName;

  const growth = Object.fromEntries(
    GROWTH_MEASURES.map((measure) => {
      const field =
        measure === "weight"
          ? "weightKg"
          : measure === "height"
            ? "heightCm"
            : "headCm";
      const points: GrowthPoint[] = [];
      for (const r of rows) {
        const value = r[field];
        if (value == null) continue;
        const at = ageInMonths(dob, r.measuredOn);
        const lms = sex ? lmsAt(sex, measure, at) : null;
        const z = lms ? zScore(value, lms) : NaN;
        points.push({
          on: iso(r.measuredOn),
          months: Math.round(at * 100) / 100,
          value,
          z: Number.isFinite(z) ? Math.round(z * 100) / 100 : NaN,
          percentile: Number.isFinite(z) ? percentileFromZ(z) : NaN,
          source: r.source,
        });
      }
      const charted = points.filter((p) => Number.isFinite(p.z));
      const window = sex ? chartWindow(measure, months) : null;
      const last = points[points.length - 1] ?? null;
      return [
        measure,
        {
          available: !!window,
          window,
          curves: sex && window ? chartCurves(sex, measure, window) : [],
          points: charted.map((p) => ({ ...p })),
          latest: last
            ? {
                on: last.on,
                value: last.value,
                percentile: Number.isFinite(last.percentile)
                  ? last.percentile
                  : null,
              }
            : null,
          flags: growthFlags(measure, charted, first),
        },
      ];
    }),
  ) as Record<
    GrowthMeasure,
    {
      available: boolean;
      window: [number, number] | null;
      curves: { p: number; points: [number, number][] }[];
      points: GrowthPoint[];
      latest: { on: string; value: number; percentile: number | null } | null;
      flags: GrowthFlag[];
    }
  >;

  const checkedOn = new Map(
    checks.map((c) => [c.milestoneKey, iso(c.checkedOn)]),
  );
  const milestones = MILESTONES.map((m) => ({
    ...m,
    checkedOn: checkedOn.get(m.key) ?? null,
    state: milestoneState(m.months, months, checkedOn.has(m.key)),
  }));
  const vaccines = vaccineSubject(
    member,
    new Map(doses.map((d) => [`${d.subjectKey}:${d.vaccineKey}`, d])),
    now,
  );

  const notYet = milestones.filter((m) => m.state === "not_yet");
  const growthWatch = GROWTH_MEASURES.flatMap((m) =>
    growth[m].flags.filter((f) => f.tone === "watch"),
  );
  return {
    key: member.id,
    name: member.fullName,
    dob: iso(dob),
    age: ageText(months),
    ageMonths: Math.round(months * 10) / 10,
    sex,
    measurements: rows
      .slice()
      .reverse()
      .slice(0, 40)
      .map((r) => ({
        id: r.id,
        measuredOn: iso(r.measuredOn),
        weightKg: r.weightKg,
        heightCm: r.heightCm,
        headCm: r.headCm,
        source: r.source,
      })),
    growth,
    milestones,
    vaccines,
    summary: {
      growthWatch: growthWatch.length,
      milestonesNotYet: notYet.length,
      vaccinesOverdue: vaccines.counts.overdue,
      vaccinesDue: vaccines.counts.due,
    },
  };
}

export type ChildHealth = Awaited<ReturnType<typeof buildChild>>;

async function ownChild(
  db: PrismaClient,
  userId: string,
  memberId: string,
  now: Date,
) {
  const m = await db.patientFamilyMember.findFirst({
    where: { id: memberId, patientProfile: { userId } },
    select: MEMBER_SELECT,
  });
  if (!m) throw new AuthorizationError("NOT_FOUND", "Child not found.", 404);
  if (!isChild(m, now))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Add a date of birth under 18 years first.",
      400,
    );
  return m;
}

/** The family's children (under 18 with a date of birth), and who still needs one. */
export async function listChildren(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const members = await db.patientFamilyMember.findMany({
    where: { patientProfile: { userId } },
    orderBy: [{ dateOfBirth: "desc" }, { createdAt: "asc" }],
    select: MEMBER_SELECT,
  });
  const children = members.filter((m) => isChild(m, now));
  const needDob = members
    .filter(
      (m) =>
        !m.dateOfBirth &&
        (m.relationship === "CHILD" || m.relationship === "OTHER"),
    )
    .map((m) => ({ key: m.id, name: m.fullName }));
  return {
    children: children.map((m) => ({
      key: m.id,
      name: m.fullName,
      age: ageText(ageInMonths(m.dateOfBirth!, now)),
      sex: CHILD_SEXES.includes(m.sex as ChildSex) ? (m.sex as ChildSex) : null,
    })),
    needDob,
  };
}

export async function getChildHealth(
  db: PrismaClient,
  userId: string,
  memberId: string,
  now = new Date(),
) {
  return buildChild(db, await ownChild(db, userId, memberId, now), now);
}

export async function setChildSex(
  db: PrismaClient,
  userId: string,
  memberId: string,
  sex: unknown,
  now = new Date(),
) {
  if (!CHILD_SEXES.includes(sex as ChildSex))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Choose girl or boy.",
      400,
    );
  const m = await ownChild(db, userId, memberId, now);
  await db.patientFamilyMember.update({
    where: { id: m.id },
    data: { sex: sex as ChildSex },
  });
  return getChildHealth(db, userId, memberId, now);
}

function readNumber(v: unknown, measure: GrowthMeasure): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  const lim = GROWTH_LIMITS[measure];
  if (!Number.isFinite(n) || n < lim.min || n > lim.max) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `${MEASURE_WORDS[measure].name} should be between ${lim.min} and ${lim.max} ${lim.unit}.`,
      400,
    );
  }
  return Math.round(n * 100) / 100;
}

export type GrowthInput = {
  measuredOn?: unknown;
  weightKg?: unknown;
  heightCm?: unknown;
  headCm?: unknown;
  note?: unknown;
};

/** Beyond this many SD from the WHO curve, a value is almost surely a typo. */
const IMPLAUSIBLE_Z = 5;

function readGrowth(
  input: GrowthInput,
  member: { dateOfBirth: Date | null; sex: string | null },
  now: Date,
) {
  const dob = member.dateOfBirth!;
  const weightKg = readNumber(input.weightKg, "weight");
  const heightCm = readNumber(input.heightCm, "height");
  const headCm = readNumber(input.headCm, "head");
  if (weightKg == null && heightCm == null && headCm == null) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Enter a weight, height or head size.",
      400,
    );
  }
  const raw =
    typeof input.measuredOn === "string" && input.measuredOn
      ? input.measuredOn
      : iso(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw))
    throw new AuthorizationError("VALIDATION_ERROR", "Use a valid date.", 400);
  const measuredOn = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(measuredOn.getTime()))
    throw new AuthorizationError("VALIDATION_ERROR", "Use a valid date.", 400);
  if (measuredOn.getTime() > now.getTime() + DAY)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The date can't be in the future.",
      400,
    );
  if (measuredOn.getTime() < dob.getTime() - DAY)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The date is before the date of birth.",
      400,
    );
  const sex = CHILD_SEXES.includes(member.sex as ChildSex)
    ? (member.sex as ChildSex)
    : null;
  if (sex) {
    const at = ageInMonths(dob, measuredOn);
    const values: [GrowthMeasure, number | null][] = [
      ["weight", weightKg],
      ["height", heightCm],
      ["head", headCm],
    ];
    for (const [measure, value] of values) {
      const lms = value == null ? null : lmsAt(sex, measure, at);
      if (lms && Math.abs(zScore(value!, lms)) > IMPLAUSIBLE_Z) {
        throw new AuthorizationError(
          "VALIDATION_ERROR",
          `${MEASURE_WORDS[measure].name} of ${value} ${GROWTH_LIMITS[measure].unit} looks unlikely at this age. Please check the number.`,
          400,
        );
      }
    }
  }
  const note =
    typeof input.note === "string"
      ? input.note.trim().slice(0, 200) || null
      : null;
  return { measuredOn, weightKg, heightCm, headCm, note };
}

export async function addGrowthMeasurement(
  db: PrismaClient,
  userId: string,
  memberId: string,
  input: GrowthInput,
  now = new Date(),
) {
  const m = await ownChild(db, userId, memberId, now);
  const data = readGrowth(input, m, now);
  await db.growthMeasurement.create({
    data: {
      ...data,
      familyMemberId: m.id,
      source: "home",
      recordedById: userId,
    },
  });
  return buildChild(db, m, now);
}

export async function deleteGrowthMeasurement(
  db: PrismaClient,
  userId: string,
  memberId: string,
  measurementId: string,
  now = new Date(),
) {
  const m = await ownChild(db, userId, memberId, now);
  const row = await db.growthMeasurement.findFirst({
    where: { id: measurementId, familyMemberId: m.id },
  });
  if (!row)
    throw new AuthorizationError("NOT_FOUND", "Reading not found.", 404);
  if (row.source !== "home")
    throw new AuthorizationError(
      "FORBIDDEN",
      "A reading from your doctor can only be removed by them.",
      403,
    );
  await db.growthMeasurement.delete({ where: { id: row.id } });
  return buildChild(db, m, now);
}

export async function setMilestone(
  db: PrismaClient,
  userId: string,
  memberId: string,
  input: { milestoneKey?: unknown; checked?: unknown },
  now = new Date(),
) {
  const key = typeof input.milestoneKey === "string" ? input.milestoneKey : "";
  if (!MILESTONE_KEYS.has(key))
    throw new AuthorizationError("VALIDATION_ERROR", "Unknown milestone.", 400);
  const m = await ownChild(db, userId, memberId, now);
  if (input.checked === false) {
    await db.milestoneCheck.deleteMany({
      where: { familyMemberId: m.id, milestoneKey: key },
    });
  } else {
    const checkedOn = new Date(`${iso(now)}T00:00:00Z`);
    await db.milestoneCheck.upsert({
      where: {
        familyMemberId_milestoneKey: {
          familyMemberId: m.id,
          milestoneKey: key,
        },
      },
      create: { familyMemberId: m.id, milestoneKey: key, checkedOn },
      update: {},
    });
  }
  return buildChild(db, m, now);
}

// ── Doctor side ─────────────────────────────────────────────────────────────

/**
 * The doctor sees a child's page when the patient key ("parentUserId:memberId")
 * belongs to a child they have an appointment with.
 */
async function doctorChild(
  db: PrismaClient,
  doctorUserId: string,
  patientKey: string,
  now: Date,
) {
  const [patientUserId, memberId] = patientKey.split(":");
  if (!patientUserId || !memberId) return null;
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true },
  });
  if (!doctor) throw new AuthorizationError("FORBIDDEN", "Doctors only.", 403);
  const seen = await db.appointment.findFirst({
    where: {
      doctorProfileId: doctor.id,
      patientUserId,
      familyMemberId: memberId,
    },
    select: { id: true },
  });
  if (!seen)
    throw new AuthorizationError("NOT_FOUND", "Patient not found.", 404);
  const m = await db.patientFamilyMember.findFirst({
    where: { id: memberId, patientProfile: { userId: patientUserId } },
    select: MEMBER_SELECT,
  });
  if (!m || !isChild(m, now)) return null;
  return m;
}

/** `null` when the patient is not a child (or has no date of birth). */
export async function doctorChildHealth(
  db: PrismaClient,
  doctorUserId: string,
  patientKey: string,
  now = new Date(),
) {
  const m = await doctorChild(db, doctorUserId, patientKey, now);
  return m ? buildChild(db, m, now) : null;
}

export async function doctorAddGrowthMeasurement(
  db: PrismaClient,
  doctorUserId: string,
  patientKey: string,
  input: GrowthInput,
  now = new Date(),
) {
  const m = await doctorChild(db, doctorUserId, patientKey, now);
  if (!m)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Growth charts are for children with a date of birth.",
      400,
    );
  const data = readGrowth(input, m, now);
  await db.growthMeasurement.create({
    data: {
      ...data,
      familyMemberId: m.id,
      source: "doctor",
      recordedById: doctorUserId,
    },
  });
  return buildChild(db, m, now);
}

export async function doctorDeleteGrowthMeasurement(
  db: PrismaClient,
  doctorUserId: string,
  patientKey: string,
  measurementId: string,
  now = new Date(),
) {
  const m = await doctorChild(db, doctorUserId, patientKey, now);
  if (!m) throw new AuthorizationError("NOT_FOUND", "Reading not found.", 404);
  const row = await db.growthMeasurement.findFirst({
    where: {
      id: measurementId,
      familyMemberId: m.id,
      source: "doctor",
      recordedById: doctorUserId,
    },
  });
  if (!row)
    throw new AuthorizationError("NOT_FOUND", "Reading not found.", 404);
  await db.growthMeasurement.delete({ where: { id: row.id } });
  return buildChild(db, m, now);
}
