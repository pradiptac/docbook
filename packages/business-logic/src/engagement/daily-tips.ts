import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "../clinics/service";
import { getPointsConfig, pointsTable } from "./care-points";
import { istDateString } from "./dates";
import {
  BUILTIN_TIPS,
  TIP_AUDIENCES,
  TIP_TOPICS,
  type TipAudience,
  type TipTopic,
} from "./tip-library";

/**
 * Plan I1: one short health tip a day and one true-or-false quiz a week,
 * matched to the person (age, life stage, care programmes, season). Doctors
 * and clinics can pin their own tips for patients who have visited them.
 * The same tip stays for the whole IST day, and the same quiz for the week.
 */

const DAY = 86_400_000;
const IST_MS = 330 * 60_000;
/** Own tips a doctor or clinic can have switched on at once. */
export const MAX_OWN_TIPS = 10;
/** Longest a pinned tip can run. */
export const MAX_PIN_DAYS = 90;

let libraryReady: Promise<void> | null = null;
/** Add the built-in tips once; rows already there (even edited ones) are left alone. */
export function ensureTipLibrary(db: PrismaClient): Promise<void> {
  libraryReady ??= db.healthTip
    .createMany({
      data: BUILTIN_TIPS.map((t) => ({
        key: t.key,
        kind: t.kind,
        topic: t.topic,
        title: t.title,
        titleHi: t.titleHi,
        body: t.body,
        bodyHi: t.bodyHi,
        answer: t.kind === "quiz" ? (t.answer ?? null) : null,
        audience: t.audience ?? [],
        months: t.months ?? [],
      })),
      skipDuplicates: true,
    })
    .then(() => undefined)
    .catch((e) => {
      libraryReady = null;
      throw e;
    });
  return libraryReady;
}

/** Pure: the Monday (IST) of the week holding this yyyy-mm-dd day. */
export function istWeekStart(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * DAY).toISOString().slice(0, 10);
}

/** Pure: a stable small number from a string, for picking without storing state. */
export function seedOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type TipPerson = {
  age: number | null;
  sex: string | null;
  pregnant: boolean;
  hasYoungChild: boolean;
  programmes: string[];
};

/** Pure: the audience words that fit this person. */
export function tipAudienceTags(p: TipPerson): TipAudience[] {
  const tags = new Set<TipAudience>();
  if (p.age != null && p.age >= 60) tags.add("older");
  if (p.sex === "female") tags.add("women");
  if (p.sex === "male") tags.add("men");
  if (p.pregnant) tags.add("pregnancy");
  if (p.hasYoungChild) tags.add("child");
  for (const k of p.programmes) {
    if (k === "pregnancy") tags.add("pregnancy");
    else if ((TIP_AUDIENCES as readonly string[]).includes(k))
      tags.add(k as TipAudience);
  }
  return [...tags];
}

/** Pure: whether a tip suits these audience words in this IST month. */
export function tipFits(
  t: { audience: string[]; months: number[] },
  tags: string[],
  month: number,
): boolean {
  if (t.months.length && !t.months.includes(month)) return false;
  return !t.audience.length || t.audience.some((a) => tags.includes(a));
}

/**
 * Pure: choose one item. Ones suited to the person's own audience come first
 * (so a BP patient sees BP tips more often), then the rest; seen ones only
 * when nothing new is left.
 */
export function pickTip<T extends { id: string; audience: string[] }>(
  items: T[],
  seen: Set<string>,
  seed: number,
): T | null {
  if (!items.length) return null;
  const fresh = items.filter((t) => !seen.has(t.id));
  const pool = fresh.length ? fresh : items;
  const targeted = pool.filter((t) => t.audience.length);
  // Every other day, prefer a targeted tip when there is one.
  const from = targeted.length && seed % 2 === 0 ? targeted : pool;
  const sorted = [...from].sort((a, b) => a.id.localeCompare(b.id));
  return sorted[seed % sorted.length] ?? null;
}

const ageOn = (dob: Date, now: Date) => {
  const n = new Date(now.getTime() + IST_MS);
  let a = n.getUTCFullYear() - dob.getUTCFullYear();
  if (
    n.getUTCMonth() < dob.getUTCMonth() ||
    (n.getUTCMonth() === dob.getUTCMonth() && n.getUTCDate() < dob.getUTCDate())
  )
    a--;
  return a;
};

async function personFor(
  db: PrismaClient,
  userId: string,
  now: Date,
): Promise<TipPerson> {
  const [hp, preg, programmes, kids] = await Promise.all([
    db.patientHealthProfile.findUnique({
      where: { subjectKey: `${userId}:self` },
      select: { sex: true, dateOfBirth: true, pregnancy: true },
    }),
    db.pregnancy.count({
      where: { ownerUserId: userId, familyMemberId: null, status: "active" },
    }),
    db.healthProgram.findMany({
      where: { patientUserId: userId, endedAt: null },
      select: { kind: true },
    }),
    db.patientFamilyMember.findMany({
      where: { patientProfile: { userId }, relationship: "CHILD" },
      select: { dateOfBirth: true },
    }),
  ]);
  return {
    age: hp?.dateOfBirth ? ageOn(hp.dateOfBirth, now) : null,
    sex: hp?.sex ?? null,
    pregnant: preg > 0 || hp?.pregnancy === "pregnant",
    hasYoungChild: kids.some(
      (k) => !k.dateOfBirth || ageOn(k.dateOfBirth, now) < 13,
    ),
    programmes: [...new Set(programmes.map((p) => p.kind))],
  };
}

/** Doctors and clinics this patient completed a visit with in the last year. */
async function myCareTeam(db: PrismaClient, userId: string, now: Date) {
  const rows = await db.appointment.findMany({
    where: {
      patientUserId: userId,
      status: "COMPLETED",
      startsAt: { gte: new Date(now.getTime() - 365 * DAY) },
    },
    select: {
      doctorProfileId: true,
      clinicBranch: { select: { clinicId: true } },
      association: { select: { clinicId: true } },
    },
    take: 200,
  });
  const doctors = new Set<string>();
  const clinics = new Set<string>();
  for (const r of rows) {
    if (r.doctorProfileId) doctors.add(r.doctorProfileId);
    const c = r.clinicBranch?.clinicId ?? r.association?.clinicId;
    if (c) clinics.add(c);
  }
  return { doctors: [...doctors], clinics: [...clinics] };
}

type TipRow = {
  id: string;
  kind: string;
  title: string;
  titleHi: string | null;
  body: string;
  bodyHi: string | null;
  answer: boolean | null;
  topic: string;
  audience: string[];
  months: number[];
  doctorProfileId: string | null;
  clinicId: string | null;
};

const TIP_SELECT = {
  id: true,
  kind: true,
  title: true,
  titleHi: true,
  body: true,
  bodyHi: true,
  answer: true,
  topic: true,
  audience: true,
  months: true,
  doctorProfileId: true,
  clinicId: true,
} as const;

export type DailyTipCard = {
  id: string;
  title: string;
  body: string;
  topic: TipTopic;
  /** Language the words are in: Hindi when asked for and written, else English. */
  lang: "en" | "hi";
  /** Doctor or clinic name when they pinned it. */
  from: string | null;
  helpful: boolean | null;
};

export type WeeklyQuizCard = {
  id: string;
  statement: string;
  topic: TipTopic;
  lang: "en" | "hi";
  /** Points for answering (right or wrong). */
  points: number;
  answered: null | { choice: boolean; correct: boolean; explanation: string };
};

export type DailyTipView = {
  tip: DailyTipCard | null;
  quiz: WeeklyQuizCard | null;
};

const words = (t: TipRow, lang: string) => {
  const hi = lang === "hi" && !!t.titleHi?.trim() && !!t.bodyHi?.trim();
  return {
    title: hi ? t.titleHi! : t.title,
    body: hi ? t.bodyHi! : t.body,
    lang: hi ? ("hi" as const) : ("en" as const),
  };
};
const topicOf = (s: string): TipTopic =>
  (TIP_TOPICS as string[]).includes(s) ? (s as TipTopic) : "general";

async function fromName(db: PrismaClient, t: TipRow): Promise<string | null> {
  if (t.doctorProfileId) {
    const d = await db.doctorProfile.findUnique({
      where: { id: t.doctorProfileId },
      select: { displayName: true, user: { select: { name: true } } },
    });
    return d ? d.displayName?.trim() || d.user.name : null;
  }
  if (t.clinicId) {
    const c = await db.clinic.findUnique({
      where: { id: t.clinicId },
      select: { name: true },
    });
    return c?.name ?? null;
  }
  return null;
}

async function quizPoints(db: PrismaClient) {
  const cfg = await getPointsConfig(db);
  return cfg.enabled ? pointsTable(cfg.perVisit).quiz : 0;
}

/** Today's tip and this week's quiz for a patient. Showing them records that they were seen. */
export async function dailyTip(
  db: PrismaClient,
  userId: string,
  lang = "en",
  now = new Date(),
): Promise<DailyTipView> {
  await ensureTipLibrary(db);
  const today = istDateString(now);
  const week = istWeekStart(today);
  const month = Number(today.slice(5, 7));
  const views = await db.healthTipView.findMany({
    where: { userId },
    select: {
      tipId: true,
      day: true,
      helpful: true,
      choice: true,
      correct: true,
      tip: { select: TIP_SELECT },
    },
    orderBy: { createdAt: "desc" },
    take: 1000,
  });
  const seen = new Set(views.map((v) => v.tipId));
  const seed = seedOf(`${userId}:${today}`);

  // Tip: keep today's if one was already shown.
  let tipView = views.find((v) => v.day === today && v.tip.kind === "tip");
  let tip: TipRow | null = tipView?.tip ?? null;
  if (!tip) {
    const team = await myCareTeam(db, userId, now);
    const todayDate = new Date(`${today}T00:00:00Z`);
    const pinned =
      team.doctors.length || team.clinics.length
        ? await db.healthTip.findMany({
            where: {
              kind: "tip",
              active: true,
              OR: [
                { doctorProfileId: { in: team.doctors } },
                { clinicId: { in: team.clinics } },
              ],
              AND: [
                { OR: [{ pinFrom: null }, { pinFrom: { lte: todayDate } }] },
                { OR: [{ pinUntil: null }, { pinUntil: { gte: todayDate } }] },
              ],
            },
            select: TIP_SELECT,
          })
        : [];
    const freshPinned = pinned.filter((p) => !seen.has(p.id));
    if (freshPinned.length) tip = pickTip(freshPinned, new Set(), seed);
    else {
      const tags = tipAudienceTags(await personFor(db, userId, now));
      const library = await db.healthTip.findMany({
        where: {
          kind: "tip",
          active: true,
          doctorProfileId: null,
          clinicId: null,
        },
        select: TIP_SELECT,
      });
      tip = pickTip(
        library.filter((t) => tipFits(t, tags, month)),
        seen,
        seed,
      );
    }
    if (tip)
      await db.healthTipView
        .upsert({
          where: { userId_tipId: { userId, tipId: tip.id } },
          create: { userId, tipId: tip.id, day: today },
          update: { day: today },
        })
        .catch(() => null); // two loads at once: the other one recorded it
    tipView = undefined;
  }

  // Quiz: the one shown this week, else a new one.
  const quizView = views.find((v) => v.tip.kind === "quiz" && v.day >= week);
  let quiz: TipRow | null = quizView?.tip ?? null;
  if (!quiz) {
    const tags = tipAudienceTags(await personFor(db, userId, now));
    const quizzes = await db.healthTip.findMany({
      where: {
        kind: "quiz",
        active: true,
        doctorProfileId: null,
        clinicId: null,
        answer: { not: null },
      },
      select: TIP_SELECT,
    });
    const fresh = quizzes.filter(
      (q) => !seen.has(q.id) && tipFits(q, tags, month),
    );
    quiz = pickTip(fresh, new Set(), seedOf(`${userId}:${week}`));
    if (quiz)
      await db.healthTipView.createMany({
        data: [{ userId, tipId: quiz.id, day: today }],
        skipDuplicates: true,
      });
  }

  const tipCard: DailyTipCard | null = tip
    ? {
        id: tip.id,
        ...words(tip, lang),
        topic: topicOf(tip.topic),
        from: await fromName(db, tip),
        helpful: tipView?.helpful ?? null,
      }
    : null;
  let quizCard: WeeklyQuizCard | null = null;
  if (quiz) {
    const w = words(quiz, lang);
    quizCard = {
      id: quiz.id,
      statement: w.title,
      topic: topicOf(quiz.topic),
      lang: w.lang,
      points: await quizPoints(db),
      answered:
        quizView?.choice != null
          ? {
              choice: quizView.choice,
              correct: quizView.correct ?? false,
              explanation: w.body,
            }
          : null,
    };
  }
  return { tip: tipCard, quiz: quizCard };
}

/** Answer this week's quiz. Answering at all earns the points, once. */
export async function answerQuiz(
  db: PrismaClient,
  userId: string,
  input: { tipId?: unknown; choice?: unknown; lang?: unknown },
  now = new Date(),
): Promise<{
  correct: boolean;
  answer: boolean;
  explanation: string;
  points: number;
}> {
  const tipId = typeof input.tipId === "string" ? input.tipId : "";
  if (typeof input.choice !== "boolean")
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Choose true or false.",
      400,
    );
  const view = await db.healthTipView.findUnique({
    where: { userId_tipId: { userId, tipId } },
    include: { tip: true },
  });
  const week = istWeekStart(istDateString(now));
  if (
    !view ||
    view.tip.kind !== "quiz" ||
    view.tip.answer == null ||
    view.day < week
  )
    throw new AuthorizationError(
      "NOT_FOUND",
      "This quiz is not open for you this week.",
      404,
    );
  const lang = input.lang === "hi" ? "hi" : "en";
  const explanation = words(view.tip, lang).body;
  if (view.choice != null)
    return {
      correct: view.correct ?? false,
      answer: view.tip.answer,
      explanation,
      points: 0,
    };
  const correct = input.choice === view.tip.answer;
  const done = await db.healthTipView.updateMany({
    where: { id: view.id, choice: null },
    data: { choice: input.choice, correct, answeredAt: now },
  });
  let points = 0;
  if (done.count) {
    const p = await quizPoints(db);
    if (p) {
      const r = await db.carePointEntry.createMany({
        data: [
          {
            userId,
            points: p,
            reason: "quiz",
            refId: view.tipId,
            createdAt: now,
          },
        ],
        skipDuplicates: true,
      });
      points = r.count ? p : 0;
    }
  }
  return { correct, answer: view.tip.answer, explanation, points };
}

/** "Was this helpful?" on a tip the patient was shown. */
export async function markTipHelpful(
  db: PrismaClient,
  userId: string,
  input: { tipId?: unknown; helpful?: unknown },
): Promise<{ helpful: boolean | null }> {
  const tipId = typeof input.tipId === "string" ? input.tipId : "";
  const helpful = typeof input.helpful === "boolean" ? input.helpful : null;
  const r = await db.healthTipView.updateMany({
    where: { userId, tipId },
    data: { helpful },
  });
  if (!r.count)
    throw new AuthorizationError("NOT_FOUND", "Tip not found.", 404);
  return { helpful };
}

// ---------- Doctor and clinic tips ----------

export type TipScope = "doctor" | "clinic";

async function owner(db: PrismaClient, userId: string, scope: TipScope) {
  if (scope === "clinic") {
    const clinic = await requireOwnedClinic(db, userId);
    return { doctorProfileId: null, clinicId: clinic.id, name: clinic.name };
  }
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: { id: true, displayName: true, user: { select: { name: true } } },
  });
  if (!d)
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  return {
    doctorProfileId: d.id,
    clinicId: null,
    name: d.displayName?.trim() || d.user.name,
  };
}

export type OwnTipRow = {
  id: string;
  title: string;
  body: string;
  titleHi: string | null;
  bodyHi: string | null;
  topic: TipTopic;
  active: boolean;
  pinFrom: string | null;
  pinUntil: string | null;
  shown: number;
  helpful: number;
};

const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

async function statsFor(db: PrismaClient, ids: string[]) {
  if (!ids.length)
    return new Map<
      string,
      { shown: number; helpful: number; answered: number; correct: number }
    >();
  const [shown, helpful, answered, correct] = await Promise.all([
    db.healthTipView.groupBy({
      by: ["tipId"],
      where: { tipId: { in: ids } },
      _count: { _all: true },
    }),
    db.healthTipView.groupBy({
      by: ["tipId"],
      where: { tipId: { in: ids }, helpful: true },
      _count: { _all: true },
    }),
    db.healthTipView.groupBy({
      by: ["tipId"],
      where: { tipId: { in: ids }, choice: { not: null } },
      _count: { _all: true },
    }),
    db.healthTipView.groupBy({
      by: ["tipId"],
      where: { tipId: { in: ids }, correct: true },
      _count: { _all: true },
    }),
  ]);
  const m = new Map<
    string,
    { shown: number; helpful: number; answered: number; correct: number }
  >();
  const get = (id: string) =>
    m.get(id) ??
    m.set(id, { shown: 0, helpful: 0, answered: 0, correct: 0 }).get(id)!;
  for (const r of shown) get(r.tipId).shown = r._count._all;
  for (const r of helpful) get(r.tipId).helpful = r._count._all;
  for (const r of answered) get(r.tipId).answered = r._count._all;
  for (const r of correct) get(r.tipId).correct = r._count._all;
  return m;
}

export async function listOwnTips(
  db: PrismaClient,
  userId: string,
  scope: TipScope,
  take = 100,
) {
  const o = await owner(db, userId, scope);
  const rows = await db.healthTip.findMany({
    where: o.clinicId
      ? { clinicId: o.clinicId }
      : { doctorProfileId: o.doctorProfileId },
    orderBy: { createdAt: "desc" },
    take,
  });
  const stats = await statsFor(
    db,
    rows.map((r) => r.id),
  );
  return {
    name: o.name,
    max: MAX_OWN_TIPS,
    topics: TIP_TOPICS,
    tips: rows.map((r): OwnTipRow => ({
      id: r.id,
      title: r.title,
      body: r.body,
      titleHi: r.titleHi,
      bodyHi: r.bodyHi,
      topic: topicOf(r.topic),
      active: r.active,
      pinFrom: dayOf(r.pinFrom),
      pinUntil: dayOf(r.pinUntil),
      shown: stats.get(r.id)?.shown ?? 0,
      helpful: stats.get(r.id)?.helpful ?? 0,
    })),
  };
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
function cleanText(
  v: unknown,
  label: string,
  min: number,
  max: number,
  required: boolean,
): string | null {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  if (!s) {
    if (required)
      throw new AuthorizationError(
        "VALIDATION_ERROR",
        `Write the ${label}.`,
        400,
      );
    return null;
  }
  if (s.length < min || s.length > max)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `The ${label} should be ${min} to ${max} characters.`,
      400,
    );
  return s;
}
function cleanDay(v: unknown, label: string): Date | null {
  if (v == null || v === "") return null;
  if (
    typeof v !== "string" ||
    !ISO.test(v) ||
    Number.isNaN(Date.parse(`${v}T00:00:00Z`))
  )
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `Choose a valid ${label} date.`,
      400,
    );
  return new Date(`${v}T00:00:00Z`);
}

export type OwnTipInput = {
  title?: unknown;
  body?: unknown;
  titleHi?: unknown;
  bodyHi?: unknown;
  topic?: unknown;
  pinFrom?: unknown;
  pinUntil?: unknown;
  active?: unknown;
};

function cleanOwnTip(input: OwnTipInput, now: Date) {
  const title = cleanText(input.title, "title", 3, 80, true)!;
  const body = cleanText(input.body, "tip", 10, 400, true)!;
  const titleHi = cleanText(input.titleHi, "Hindi title", 2, 80, false);
  const bodyHi = cleanText(input.bodyHi, "Hindi tip", 5, 400, false);
  if (!!titleHi !== !!bodyHi)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Add both the Hindi title and the Hindi tip, or neither.",
      400,
    );
  const topic = topicOf(
    typeof input.topic === "string" ? input.topic : "general",
  );
  const today = new Date(`${istDateString(now)}T00:00:00Z`);
  const pinFrom = cleanDay(input.pinFrom, "start") ?? today;
  const pinUntil =
    cleanDay(input.pinUntil, "end") ?? new Date(pinFrom.getTime() + 29 * DAY);
  if (pinUntil < pinFrom)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The end date is before the start date.",
      400,
    );
  if (pinUntil < today)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The end date has already passed.",
      400,
    );
  if ((pinUntil.getTime() - pinFrom.getTime()) / DAY + 1 > MAX_PIN_DAYS)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `A tip can run for up to ${MAX_PIN_DAYS} days.`,
      400,
    );
  return { title, body, titleHi, bodyHi, topic, pinFrom, pinUntil };
}

async function checkRoom(
  db: PrismaClient,
  where: { doctorProfileId?: string | null; clinicId?: string | null },
  exceptId?: string,
) {
  const n = await db.healthTip.count({
    where: {
      ...where,
      active: true,
      ...(exceptId ? { id: { not: exceptId } } : {}),
    },
  });
  if (n >= MAX_OWN_TIPS)
    throw new AuthorizationError(
      "TIP_LIMIT",
      `You can have up to ${MAX_OWN_TIPS} tips switched on. Switch one off first.`,
      409,
    );
}

export async function createOwnTip(
  db: PrismaClient,
  userId: string,
  scope: TipScope,
  input: OwnTipInput,
  now = new Date(),
) {
  const o = await owner(db, userId, scope);
  const v = cleanOwnTip(input, now);
  const where = o.clinicId
    ? { clinicId: o.clinicId }
    : { doctorProfileId: o.doctorProfileId };
  await checkRoom(db, where);
  const t = await db.healthTip.create({
    data: {
      ...v,
      ...where,
      kind: "tip",
      audience: [],
      months: [],
      createdByUserId: userId,
    },
  });
  return { id: t.id };
}

async function ownRow(
  db: PrismaClient,
  userId: string,
  scope: TipScope,
  id: string,
) {
  const o = await owner(db, userId, scope);
  const t = await db.healthTip.findUnique({ where: { id } });
  const mine =
    t &&
    (o.clinicId
      ? t.clinicId === o.clinicId
      : t.doctorProfileId === o.doctorProfileId);
  if (!t || !mine)
    throw new AuthorizationError("NOT_FOUND", "Tip not found.", 404);
  return { o, t };
}

export async function updateOwnTip(
  db: PrismaClient,
  userId: string,
  scope: TipScope,
  id: string,
  input: OwnTipInput,
  now = new Date(),
) {
  const { o, t } = await ownRow(db, userId, scope, id);
  const where = o.clinicId
    ? { clinicId: o.clinicId }
    : { doctorProfileId: o.doctorProfileId };
  // Only switching on or off.
  if (input.title === undefined && typeof input.active === "boolean") {
    if (input.active && !t.active) await checkRoom(db, where, id);
    await db.healthTip.update({
      where: { id },
      data: { active: input.active },
    });
    return { id };
  }
  const v = cleanOwnTip(input, now);
  const active = typeof input.active === "boolean" ? input.active : t.active;
  if (active && !t.active) await checkRoom(db, where, id);
  await db.healthTip.update({ where: { id }, data: { ...v, active } });
  return { id };
}

export async function deleteOwnTip(
  db: PrismaClient,
  userId: string,
  scope: TipScope,
  id: string,
) {
  await ownRow(db, userId, scope, id);
  await db.healthTip.delete({ where: { id } });
  return { deleted: true };
}

// ---------- Admin library ----------

export type AdminTipRow = {
  id: string;
  key: string | null;
  kind: "tip" | "quiz";
  title: string;
  titleHi: string | null;
  body: string;
  bodyHi: string | null;
  answer: boolean | null;
  topic: TipTopic;
  audience: string[];
  months: number[];
  active: boolean;
  shown: number;
  helpful: number;
  answered: number;
  correct: number;
};

export async function adminTipLibrary(db: PrismaClient, now = new Date()) {
  await ensureTipLibrary(db);
  const rows = await db.healthTip.findMany({
    where: { doctorProfileId: null, clinicId: null },
    orderBy: [{ kind: "desc" }, { createdAt: "asc" }],
  });
  const stats = await statsFor(
    db,
    rows.map((r) => r.id),
  );
  const since = istDateString(now, -6);
  const [weekShown, weekAnswered, weekReaders, pinnedDoctors, pinnedClinics] =
    await Promise.all([
      db.healthTipView.count({
        where: { day: { gte: since }, tip: { kind: "tip" } },
      }),
      db.healthTipView.count({
        where: { answeredAt: { gte: new Date(now.getTime() - 7 * DAY) } },
      }),
      db.healthTipView
        .groupBy({ by: ["userId"], where: { day: { gte: since } } })
        .then((r) => r.length),
      db.healthTip.count({
        where: { doctorProfileId: { not: null }, active: true },
      }),
      db.healthTip.count({ where: { clinicId: { not: null }, active: true } }),
    ]);
  return {
    topics: TIP_TOPICS,
    audiences: TIP_AUDIENCES,
    summary: {
      weekShown,
      weekAnswered,
      weekReaders,
      pinnedDoctors,
      pinnedClinics,
    },
    tips: rows.map((r): AdminTipRow => ({
      id: r.id,
      key: r.key,
      kind: r.kind === "quiz" ? "quiz" : "tip",
      title: r.title,
      titleHi: r.titleHi,
      body: r.body,
      bodyHi: r.bodyHi,
      answer: r.answer,
      topic: topicOf(r.topic),
      audience: r.audience,
      months: r.months,
      active: r.active,
      ...(stats.get(r.id) ?? { shown: 0, helpful: 0, answered: 0, correct: 0 }),
    })),
  };
}

export type AdminTipInput = OwnTipInput & {
  kind?: unknown;
  answer?: unknown;
  audience?: unknown;
  months?: unknown;
};

function cleanAdminTip(input: AdminTipInput) {
  const kind = input.kind === "quiz" ? "quiz" : "tip";
  const title = cleanText(
    input.title,
    kind === "quiz" ? "statement" : "title",
    3,
    160,
    true,
  )!;
  const body = cleanText(
    input.body,
    kind === "quiz" ? "explanation" : "tip",
    10,
    500,
    true,
  )!;
  const titleHi = cleanText(input.titleHi, "Hindi title", 2, 160, false);
  const bodyHi = cleanText(input.bodyHi, "Hindi text", 5, 500, false);
  if (!!titleHi !== !!bodyHi)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Add both Hindi fields, or neither.",
      400,
    );
  if (kind === "quiz" && typeof input.answer !== "boolean")
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Choose whether the statement is true or false.",
      400,
    );
  const audience = Array.isArray(input.audience)
    ? [
        ...new Set(
          input.audience.filter(
            (a): a is string =>
              typeof a === "string" &&
              (TIP_AUDIENCES as readonly string[]).includes(a),
          ),
        ),
      ]
    : [];
  const months = Array.isArray(input.months)
    ? [
        ...new Set(
          input.months
            .map(Number)
            .filter((m) => Number.isInteger(m) && m >= 1 && m <= 12),
        ),
      ].sort((a, b) => a - b)
    : [];
  return {
    kind,
    title,
    body,
    titleHi,
    bodyHi,
    answer: kind === "quiz" ? (input.answer as boolean) : null,
    topic: topicOf(typeof input.topic === "string" ? input.topic : "general"),
    audience,
    months,
    active: typeof input.active === "boolean" ? input.active : true,
  };
}

export async function adminCreateTip(
  db: PrismaClient,
  userId: string,
  input: AdminTipInput,
) {
  const t = await db.healthTip.create({
    data: { ...cleanAdminTip(input), createdByUserId: userId },
  });
  return { id: t.id };
}

export async function adminUpdateTip(
  db: PrismaClient,
  id: string,
  input: AdminTipInput,
) {
  const t = await db.healthTip.findUnique({ where: { id } });
  if (!t || t.doctorProfileId || t.clinicId)
    throw new AuthorizationError("NOT_FOUND", "Tip not found.", 404);
  if (input.title === undefined && typeof input.active === "boolean") {
    await db.healthTip.update({
      where: { id },
      data: { active: input.active },
    });
    return { id };
  }
  const v = cleanAdminTip({ ...input, kind: t.kind });
  await db.healthTip.update({ where: { id }, data: v });
  return { id };
}
