import { randomInt } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "../clinics/service";
import { getPointsConfig, pointsTable } from "./care-points";
import { istDateString } from "./dates";
import { notifyUser } from "./inbox";
import type { TipTopic } from "./tip-library";

/**
 * Plan I2: 7 or 21 day health challenges, one tap a day. Patients start one
 * for themselves and family (shared with a code), or join one their doctor
 * or clinic runs. Missing one day a week still finishes. Clinic rankings
 * count days taken part, never health readings.
 */

const DAY = 86_400_000;
export const MAX_ACTIVE_CHALLENGES = 3;
export const MAX_FAMILY_MEMBERS = 12;
export const MAX_RUN_CHALLENGES = 3;
/** Finished challenges earn points at most this many times per IST month. */
export const CHALLENGE_AWARDS_PER_MONTH = 2;

export type ChallengeTemplate = {
  key: string;
  topic: TipTopic;
  title: string;
  titleHi: string;
  /** What the person taps to say they did today. */
  action: string;
  actionHi: string;
  days: number[];
  /** Suggested first for these programmes. */
  forProgrammes?: string[];
};

export const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  {
    key: "walk30",
    topic: "move",
    title: "Walk 30 minutes",
    titleHi: "30 मिनट टहलें",
    action: "I walked 30 minutes",
    actionHi: "मैंने 30 मिनट टहला",
    days: [7, 21],
  },
  {
    key: "water8",
    topic: "water",
    title: "Drink 8 glasses of water",
    titleHi: "8 गिलास पानी पिएँ",
    action: "I drank 8 glasses",
    actionHi: "मैंने 8 गिलास पानी पिया",
    days: [7, 21],
  },
  {
    key: "nosugar",
    topic: "food",
    title: "No sugary drinks",
    titleHi: "मीठे पेय नहीं",
    action: "No sugary drinks today",
    actionHi: "आज कोई मीठा पेय नहीं",
    days: [7, 21],
    forProgrammes: ["diabetes", "weight"],
  },
  {
    key: "sleep11",
    topic: "sleep",
    title: "Sleep by 11 pm",
    titleHi: "रात 11 बजे तक सोएँ",
    action: "I slept by 11 pm",
    actionHi: "मैं 11 बजे तक सो गया",
    days: [7, 21],
  },
  {
    key: "bpdaily",
    topic: "heart",
    title: "Check BP every day",
    titleHi: "रोज़ बीपी जाँचें",
    action: "I checked my BP",
    actionHi: "मैंने बीपी जाँचा",
    days: [7, 21],
    forProgrammes: ["hypertension"],
  },
  {
    key: "veg",
    topic: "food",
    title: "Vegetables with every meal",
    titleHi: "हर खाने में सब्ज़ी",
    action: "Vegetables with every meal",
    actionHi: "हर खाने में सब्ज़ी खाई",
    days: [7, 21],
  },
  {
    key: "stretch10",
    topic: "move",
    title: "10 minutes of stretching",
    titleHi: "10 मिनट स्ट्रेचिंग",
    action: "I stretched for 10 minutes",
    actionHi: "मैंने 10 मिनट स्ट्रेचिंग की",
    days: [7, 21],
  },
  {
    key: "noscreen",
    topic: "mind",
    title: "No screens 30 minutes before bed",
    titleHi: "सोने से 30 मिनट पहले स्क्रीन नहीं",
    action: "No screens before bed",
    actionHi: "सोने से पहले स्क्रीन नहीं",
    days: [7, 21],
  },
];
const templateOf = (key: string) =>
  CHALLENGE_TEMPLATES.find((t) => t.key === key) ?? null;

/** Pure: days needed to finish a window of `len` days (one miss a week is fine). */
export function finishLine(len: number): number {
  return Math.max(1, len - Math.floor(len / 7));
}

const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const dayOf = (d: Date) => d.toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) =>
  Math.round(
    (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY,
  );

export type DotState = "done" | "missed" | "today" | "open" | "future";

/** Pure: progress of one member through their window (first day they could take part to the end). */
export function challengeProgress(
  checkins: string[],
  from: string,
  to: string,
  today: string,
) {
  const set = new Set(checkins.filter((d) => d >= from && d <= to));
  const len = daysBetween(from, to) + 1;
  const need = finishLine(len);
  const dots: { day: string; state: DotState }[] = [];
  for (let i = 0; i < len; i++) {
    const d = addDays(from, i);
    const state: DotState = set.has(d)
      ? "done"
      : d === today
        ? "today"
        : d > today
          ? "future"
          : d === addDays(today, -1)
            ? "open"
            : "missed";
    dots.push({ day: d, state });
  }
  // Streak: back from today (or yesterday when today is not done yet).
  let streak = 0;
  let d = set.has(today) ? today : addDays(today, -1);
  while (set.has(d)) {
    streak++;
    d = addDays(d, -1);
  }
  return {
    done: set.size,
    need,
    len,
    streak,
    finished: set.size >= need,
    dots,
  };
}

/** Pure: longest run of consecutive days. */
export function longestRun(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** "Arjun Phonecall" → "Arjun P." so rankings don't show full names. */
export function challengeName(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Member";
  return parts.length > 1
    ? `${parts[0]} ${parts[parts.length - 1]![0]!.toUpperCase()}.`
    : parts[0]!;
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () =>
  Array.from(
    { length: 6 },
    () => CODE_CHARS[randomInt(CODE_CHARS.length)],
  ).join("");

async function careTeam(db: PrismaClient, userId: string, now: Date) {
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

async function runnerName(
  db: PrismaClient,
  c: { doctorProfileId: string | null; clinicId: string | null },
) {
  if (c.doctorProfileId) {
    const d = await db.doctorProfile.findUnique({
      where: { id: c.doctorProfileId },
      select: { displayName: true, user: { select: { name: true } } },
    });
    return d ? d.displayName?.trim() || d.user.name : null;
  }
  if (c.clinicId)
    return (
      (
        await db.clinic.findUnique({
          where: { id: c.clinicId },
          select: { name: true },
        })
      )?.name ?? null
    );
  return null;
}

const words = (t: ChallengeTemplate, lang: string) =>
  lang === "hi"
    ? { title: t.titleHi, action: t.actionHi }
    : { title: t.title, action: t.action };

export type ChallengeBadge = {
  key: "first" | "streak7" | "finisher" | "champion21" | "team" | "cheer";
  earned: boolean;
};

export type ChallengeCard = {
  id: string;
  templateKey: string;
  topic: TipTopic;
  title: string;
  action: string;
  days: number;
  startDate: string;
  endDate: string;
  kind: "family" | "clinic";
  from: string | null;
  joinCode: string | null;
  started: boolean;
  ended: boolean;
  me: ReturnType<typeof challengeProgress> & {
    canYesterday: boolean;
    joinedOn: string;
  };
  members: {
    userId: string;
    name: string;
    done: number;
    streak: number;
    finished: boolean;
    isMe: boolean;
    cheered: boolean;
  }[];
  /** Clinic challenges: my place by days taken part. */
  rank: { rank: number; of: number } | null;
  cheersToday: number;
};

type ChallengeWithMembers = Awaited<ReturnType<typeof loadChallenge>>;
function loadChallenge(db: PrismaClient, id: string) {
  return db.healthChallenge.findUnique({
    where: { id },
    include: {
      members: {
        where: { leftAt: null },
        include: { checkins: { select: { day: true } } },
      },
    },
  });
}

function memberWindow(c: { startDate: Date; endDate: Date }, joinedAt: Date) {
  const start = dayOf(c.startDate);
  const joined = istDateString(joinedAt);
  return { from: joined > start ? joined : start, to: dayOf(c.endDate) };
}

async function cardFor(
  db: PrismaClient,
  c: NonNullable<ChallengeWithMembers>,
  userId: string,
  lang: string,
  today: string,
): Promise<ChallengeCard | null> {
  const t = templateOf(c.templateKey);
  const mine = c.members.find((m) => m.userId === userId);
  if (!t || !mine) return null;
  const w = memberWindow(c, mine.joinedAt);
  const me = challengeProgress(
    mine.checkins.map((x) => x.day),
    w.from,
    w.to,
    today,
  );
  const users = await db.user.findMany({
    where: { id: { in: c.members.map((m) => m.userId) } },
    select: { id: true, name: true },
  });
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  const cheers = await db.challengeCheer.findMany({
    where: {
      challengeId: c.id,
      day: today,
      OR: [{ fromUserId: userId }, { toUserId: userId }],
    },
    select: { fromUserId: true, toUserId: true },
  });
  const cheeredTo = new Set(
    cheers.filter((x) => x.fromUserId === userId).map((x) => x.toUserId),
  );
  const rows = c.members.map((m) => {
    const mw = memberWindow(c, m.joinedAt);
    const p = challengeProgress(
      m.checkins.map((x) => x.day),
      mw.from,
      mw.to,
      today,
    );
    return {
      userId: m.userId,
      name:
        m.userId === userId
          ? (nameOf.get(m.userId)?.split(/\s+/)[0] ?? "You")
          : challengeName(nameOf.get(m.userId)),
      done: p.done,
      streak: p.streak,
      finished: p.finished,
      isMe: m.userId === userId,
      cheered: cheeredTo.has(m.userId),
    };
  });
  rows.sort(
    (a, b) =>
      b.done - a.done || b.streak - a.streak || a.name.localeCompare(b.name),
  );
  const clinic = c.kind === "clinic";
  const rankIdx = rows.findIndex((r) => r.isMe);
  const start = dayOf(c.startDate);
  const end = dayOf(c.endDate);
  return {
    id: c.id,
    templateKey: c.templateKey,
    topic: t.topic,
    ...words(t, lang),
    days: c.days,
    startDate: start,
    endDate: end,
    kind: clinic ? "clinic" : "family",
    from: clinic ? await runnerName(db, c) : null,
    joinCode: clinic ? null : c.joinCode,
    started: today >= start,
    ended: today > end,
    me: {
      ...me,
      canYesterday: addDays(today, -1) >= w.from && addDays(today, -1) <= w.to,
      joinedOn: w.from,
    },
    // Clinic challenges list the top ten (and you); family lists everyone.
    members: clinic ? rows.filter((r, i) => i < 10 || r.isMe) : rows,
    rank: clinic ? { rank: rankIdx + 1, of: rows.length } : null,
    cheersToday: cheers.filter((x) => x.toUserId === userId).length,
  };
}

/** The patient's challenges page: active and finished ones, clinic ones to join, templates and badges. */
export async function myChallenges(
  db: PrismaClient,
  userId: string,
  lang = "en",
  now = new Date(),
) {
  const today = istDateString(now);
  const memberships = await db.challengeMember.findMany({
    where: { userId, leftAt: null, challenge: { cancelledAt: null } },
    select: {
      challengeId: true,
      finishedAt: true,
      challenge: { select: { endDate: true, days: true, kind: true } },
    },
    orderBy: { joinedAt: "desc" },
    take: 60,
  });
  const activeIds = memberships
    .filter((m) => dayOf(m.challenge.endDate) >= addDays(today, -1))
    .map((m) => m.challengeId);
  const pastIds = memberships
    .filter((m) => dayOf(m.challenge.endDate) < addDays(today, -1))
    .map((m) => m.challengeId)
    .slice(0, 10);
  const cards = async (ids: string[]) =>
    (
      await Promise.all(
        ids.map(async (id) => {
          const c = await loadChallenge(db, id);
          return c ? cardFor(db, c, userId, lang, today) : null;
        }),
      )
    ).filter((x): x is ChallengeCard => !!x);
  const [active, past] = await Promise.all([cards(activeIds), cards(pastIds)]);

  const team = await careTeam(db, userId, now);
  const joined = new Set(memberships.map((m) => m.challengeId));
  const open =
    team.doctors.length || team.clinics.length
      ? await db.healthChallenge.findMany({
          where: {
            kind: "clinic",
            cancelledAt: null,
            endDate: { gte: new Date(`${addDays(today, 2)}T00:00:00Z`) },
            OR: [
              { doctorProfileId: { in: team.doctors } },
              { clinicId: { in: team.clinics } },
            ],
          },
          include: {
            _count: { select: { members: { where: { leftAt: null } } } },
          },
          orderBy: { startDate: "asc" },
          take: 10,
        })
      : [];
  const clinicOpen = await Promise.all(
    open
      .filter((c) => !joined.has(c.id))
      .map(async (c) => {
        const t = templateOf(c.templateKey)!;
        return {
          id: c.id,
          templateKey: c.templateKey,
          topic: t.topic,
          ...words(t, lang),
          days: c.days,
          startDate: dayOf(c.startDate),
          endDate: dayOf(c.endDate),
          from: await runnerName(db, c),
          members: c._count.members,
        };
      }),
  );

  const programmes = (
    await db.healthProgram.findMany({
      where: { patientUserId: userId, endedAt: null },
      select: { kind: true },
    })
  ).map((p) => p.kind);
  const templates = [...CHALLENGE_TEMPLATES]
    .sort(
      (a, b) =>
        Number(!!b.forProgrammes?.some((k) => programmes.includes(k))) -
        Number(!!a.forProgrammes?.some((k) => programmes.includes(k))),
    )
    .map((t) => ({
      key: t.key,
      topic: t.topic,
      ...words(t, lang),
      days: t.days,
      suggested: !!t.forProgrammes?.some((k) => programmes.includes(k)),
    }));

  const cfg = await getPointsConfig(db);
  return {
    active,
    past,
    clinicOpen,
    templates,
    badges: await badgesFor(db, userId),
    points: cfg.enabled ? pointsTable(cfg.perVisit).challenge : 0,
    canStart: active.filter((a) => !a.ended).length < MAX_ACTIVE_CHALLENGES,
    max: MAX_ACTIVE_CHALLENGES,
  };
}

export type MyChallenges = Awaited<ReturnType<typeof myChallenges>>;

async function badgesFor(
  db: PrismaClient,
  userId: string,
): Promise<ChallengeBadge[]> {
  const members = await db.challengeMember.findMany({
    where: { userId },
    select: {
      finishedAt: true,
      checkins: { select: { day: true } },
      challenge: {
        select: {
          days: true,
          kind: true,
          members: { select: { finishedAt: true } },
        },
      },
    },
  });
  const cheers = await db.challengeCheer.count({
    where: { fromUserId: userId },
  });
  const any = members.some((m) => m.checkins.length > 0);
  const streak = members.some(
    (m) => longestRun(m.checkins.map((c) => c.day)) >= 7,
  );
  const finished = members.filter((m) => m.finishedAt);
  return [
    { key: "first", earned: any },
    { key: "streak7", earned: streak },
    { key: "finisher", earned: finished.length > 0 },
    { key: "champion21", earned: finished.some((m) => m.challenge.days >= 21) },
    {
      key: "team",
      earned: finished.some(
        (m) =>
          m.challenge.kind === "family" &&
          m.challenge.members.filter((x) => x.finishedAt).length >= 2,
      ),
    },
    { key: "cheer", earned: cheers >= 5 },
  ];
}

async function activeCount(db: PrismaClient, userId: string, today: string) {
  return db.challengeMember.count({
    where: {
      userId,
      leftAt: null,
      challenge: {
        cancelledAt: null,
        endDate: { gte: new Date(`${today}T00:00:00Z`) },
      },
    },
  });
}

function cleanStart(v: unknown, today: string): string {
  if (v == null || v === "") return today;
  if (
    typeof v !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
    Number.isNaN(Date.parse(`${v}T00:00:00Z`))
  )
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Choose a valid start date.",
      400,
    );
  if (v < today)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The start date has passed.",
      400,
    );
  if (v > addDays(today, 30))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Start within the next 30 days.",
      400,
    );
  return v;
}

function cleanTemplate(input: { templateKey?: unknown; days?: unknown }) {
  const t = templateOf(
    typeof input.templateKey === "string" ? input.templateKey : "",
  );
  if (!t)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Choose a challenge.",
      400,
    );
  const days = Number(input.days ?? t.days[0]);
  if (!t.days.includes(days))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Choose 7 or 21 days.",
      400,
    );
  return { t, days };
}

/** Start a family challenge (you join it straight away). */
export async function startChallenge(
  db: PrismaClient,
  userId: string,
  input: { templateKey?: unknown; days?: unknown; startDate?: unknown },
  now = new Date(),
) {
  const today = istDateString(now);
  const { t, days } = cleanTemplate(input);
  const start = cleanStart(input.startDate, today);
  if ((await activeCount(db, userId, today)) >= MAX_ACTIVE_CHALLENGES)
    throw new AuthorizationError(
      "CHALLENGE_LIMIT",
      `You can take part in up to ${MAX_ACTIVE_CHALLENGES} challenges at a time.`,
      409,
    );
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const c = await db.healthChallenge.create({
        data: {
          templateKey: t.key,
          days,
          startDate: new Date(`${start}T00:00:00Z`),
          endDate: new Date(`${addDays(start, days - 1)}T00:00:00Z`),
          kind: "family",
          joinCode: newCode(),
          createdByUserId: userId,
          members: { create: { userId, joinedAt: now } },
        },
      });
      return { id: c.id, joinCode: c.joinCode };
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e;
    }
  }
  throw new AuthorizationError("CONFLICT", "Please try again.", 409);
}

/** Join a family challenge with its code, or a clinic one you can see. */
export async function joinChallenge(
  db: PrismaClient,
  userId: string,
  input: { code?: unknown; challengeId?: unknown },
  now = new Date(),
) {
  const today = istDateString(now);
  const code =
    typeof input.code === "string"
      ? input.code.replace(/\s+/g, "").toUpperCase()
      : "";
  const c = code
    ? await db.healthChallenge.findUnique({
        where: { joinCode: code },
        include: {
          _count: { select: { members: { where: { leftAt: null } } } },
        },
      })
    : typeof input.challengeId === "string"
      ? await db.healthChallenge.findUnique({
          where: { id: input.challengeId },
          include: {
            _count: { select: { members: { where: { leftAt: null } } } },
          },
        })
      : null;
  if (!c || c.cancelledAt || (code ? c.kind !== "family" : c.kind !== "clinic"))
    throw new AuthorizationError(
      "NOT_FOUND",
      code
        ? "No challenge has that code. Check it and try again."
        : "Challenge not found.",
      404,
    );
  if (c.kind === "clinic") {
    const team = await careTeam(db, userId, now);
    if (!(
      (c.doctorProfileId && team.doctors.includes(c.doctorProfileId)) ||
      (c.clinicId && team.clinics.includes(c.clinicId))
    ))
      throw new AuthorizationError("NOT_FOUND", "Challenge not found.", 404);
  }
  if (daysBetween(today, dayOf(c.endDate)) < 2)
    throw new AuthorizationError(
      "CHALLENGE_ENDING",
      "This challenge is nearly over. Start a new one instead.",
      409,
    );
  const existing = await db.challengeMember.findUnique({
    where: { challengeId_userId: { challengeId: c.id, userId } },
  });
  if (existing && !existing.leftAt) return { id: c.id };
  if (c.kind === "family" && c._count.members >= MAX_FAMILY_MEMBERS)
    throw new AuthorizationError(
      "CHALLENGE_FULL",
      `A family challenge can have up to ${MAX_FAMILY_MEMBERS} people.`,
      409,
    );
  if ((await activeCount(db, userId, today)) >= MAX_ACTIVE_CHALLENGES)
    throw new AuthorizationError(
      "CHALLENGE_LIMIT",
      `You can take part in up to ${MAX_ACTIVE_CHALLENGES} challenges at a time.`,
      409,
    );
  if (existing)
    await db.challengeMember.update({
      where: { id: existing.id },
      data: { leftAt: null },
    });
  else
    await db.challengeMember.create({
      data: { challengeId: c.id, userId, joinedAt: now },
    });
  return { id: c.id };
}

async function myMembership(
  db: PrismaClient,
  userId: string,
  challengeId: string,
) {
  const m = await db.challengeMember.findUnique({
    where: { challengeId_userId: { challengeId, userId } },
    include: { challenge: true, checkins: { select: { day: true } } },
  });
  if (!m || m.leftAt || m.challenge.cancelledAt)
    throw new AuthorizationError("NOT_FOUND", "Challenge not found.", 404);
  return m;
}

export async function leaveChallenge(
  db: PrismaClient,
  userId: string,
  challengeId: string,
) {
  const m = await myMembership(db, userId, challengeId);
  await db.challengeMember.update({
    where: { id: m.id },
    data: { leftAt: new Date() },
  });
  return { left: true };
}

/** Tap for today (or yesterday, if you forgot). `undo` takes it back. Finishing earns care points. */
export async function challengeCheckIn(
  db: PrismaClient,
  userId: string,
  challengeId: string,
  input: { day?: unknown; undo?: unknown },
  now = new Date(),
) {
  const m = await myMembership(db, userId, challengeId);
  const today = istDateString(now);
  const day = input.day === "yesterday" ? addDays(today, -1) : today;
  const w = memberWindow(m.challenge, m.joinedAt);
  if (day < w.from)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The challenge had not started for you on that day.",
      400,
    );
  if (day > w.to)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "This challenge has ended.",
      400,
    );
  if (input.undo === true) {
    if (m.finishedAt)
      throw new AuthorizationError(
        "VALIDATION_ERROR",
        "This challenge is already finished.",
        409,
      );
    await db.challengeCheckin.deleteMany({ where: { memberId: m.id, day } });
  } else {
    await db.challengeCheckin.createMany({
      data: [{ memberId: m.id, day }],
      skipDuplicates: true,
    });
  }
  const days = (
    await db.challengeCheckin.findMany({
      where: { memberId: m.id },
      select: { day: true },
    })
  ).map((x) => x.day);
  const p = challengeProgress(days, w.from, w.to, today);
  let points = 0;
  let justFinished = false;
  if (p.finished && !m.finishedAt) {
    const r = await db.challengeMember.updateMany({
      where: { id: m.id, finishedAt: null },
      data: { finishedAt: now },
    });
    justFinished = r.count > 0;
    if (justFinished) points = await awardFinish(db, userId, m.id, now);
  }
  return {
    done: p.done,
    need: p.need,
    streak: p.streak,
    finished: p.finished || !!m.finishedAt,
    justFinished,
    points,
  };
}

async function awardFinish(
  db: PrismaClient,
  userId: string,
  memberId: string,
  now: Date,
) {
  const cfg = await getPointsConfig(db);
  if (!cfg.enabled) return 0;
  const month = istDateString(now).slice(0, 7);
  const monthStart = new Date(
    Date.parse(`${month}-01T00:00:00Z`) - 330 * 60_000,
  );
  const used = await db.carePointEntry.count({
    where: { userId, reason: "challenge", createdAt: { gte: monthStart } },
  });
  if (used >= CHALLENGE_AWARDS_PER_MONTH) return 0;
  const p = pointsTable(cfg.perVisit).challenge;
  const r = await db.carePointEntry.createMany({
    data: [
      {
        userId,
        points: p,
        reason: "challenge",
        refId: memberId,
        createdAt: now,
      },
    ],
    skipDuplicates: true,
  });
  return r.count ? p : 0;
}

/** Cheer another member on, once a day each. */
export async function cheerMember(
  db: PrismaClient,
  userId: string,
  challengeId: string,
  input: { toUserId?: unknown },
  now = new Date(),
) {
  const m = await myMembership(db, userId, challengeId);
  const to = typeof input.toUserId === "string" ? input.toUserId : "";
  if (to === userId)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Cheer someone else.",
      400,
    );
  const other = await db.challengeMember.findUnique({
    where: { challengeId_userId: { challengeId, userId: to } },
  });
  if (!other || other.leftAt)
    throw new AuthorizationError("NOT_FOUND", "Member not found.", 404);
  const today = istDateString(now);
  const r = await db.challengeCheer.createMany({
    data: [{ challengeId, fromUserId: userId, toUserId: to, day: today }],
    skipDuplicates: true,
  });
  if (r.count) {
    const [me, t] = await Promise.all([
      db.user.findUnique({ where: { id: userId }, select: { name: true } }),
      Promise.resolve(templateOf(m.challenge.templateKey)),
    ]);
    await notifyUser(db, {
      userId: to,
      kind: "health",
      title: `${challengeName(me?.name)} cheered you on`,
      body: t ? `Keep going with "${t.title}".` : "Keep going.",
      href: "/patient/challenges",
    }).catch(() => null);
  }
  return { cheered: true };
}

// ---------- Doctor and clinic challenges ----------

export type ChallengeScope = "doctor" | "clinic";

async function runner(db: PrismaClient, userId: string, scope: ChallengeScope) {
  if (scope === "clinic") {
    const clinic = await requireOwnedClinic(db, userId);
    return {
      doctorProfileId: null as string | null,
      clinicId: clinic.id as string | null,
      name: clinic.name,
    };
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
    doctorProfileId: d.id as string | null,
    clinicId: null as string | null,
    name: d.displayName?.trim() || d.user.name,
  };
}

export async function listRunChallenges(
  db: PrismaClient,
  userId: string,
  scope: ChallengeScope,
  now = new Date(),
  take = 30,
) {
  const r = await runner(db, userId, scope);
  const today = istDateString(now);
  const rows = await db.healthChallenge.findMany({
    where: {
      kind: "clinic",
      ...(r.clinicId
        ? { clinicId: r.clinicId }
        : { doctorProfileId: r.doctorProfileId }),
    },
    include: {
      members: {
        where: { leftAt: null },
        include: { checkins: { select: { day: true } } },
      },
    },
    orderBy: { startDate: "desc" },
    take,
  });
  const users = await db.user.findMany({
    where: {
      id: {
        in: [...new Set(rows.flatMap((c) => c.members.map((m) => m.userId)))],
      },
    },
    select: { id: true, name: true },
  });
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  return {
    name: r.name,
    max: MAX_RUN_CHALLENGES,
    templates: CHALLENGE_TEMPLATES.map((t) => ({
      key: t.key,
      topic: t.topic,
      title: t.title,
      days: t.days,
    })),
    challenges: rows.map((c) => {
      const t = templateOf(c.templateKey);
      const board = c.members
        .map((m) => ({
          name: challengeName(nameOf.get(m.userId)),
          done: m.checkins.length,
          finished: !!m.finishedAt,
        }))
        .sort((a, b) => b.done - a.done || a.name.localeCompare(b.name));
      const start = dayOf(c.startDate);
      const end = dayOf(c.endDate);
      return {
        id: c.id,
        title: t?.title ?? c.templateKey,
        topic: t?.topic ?? "general",
        days: c.days,
        startDate: start,
        endDate: end,
        status: c.cancelledAt
          ? ("stopped" as const)
          : today < start
            ? ("upcoming" as const)
            : today > end
              ? ("ended" as const)
              : ("running" as const),
        members: c.members.length,
        checkins: c.members.reduce((s, m) => s + m.checkins.length, 0),
        finished: c.members.filter((m) => m.finishedAt).length,
        board: board.slice(0, 10),
      };
    }),
  };
}

export async function createRunChallenge(
  db: PrismaClient,
  userId: string,
  scope: ChallengeScope,
  input: { templateKey?: unknown; days?: unknown; startDate?: unknown },
  now = new Date(),
) {
  const r = await runner(db, userId, scope);
  const today = istDateString(now);
  const { t, days } = cleanTemplate(input);
  const start = cleanStart(input.startDate, today);
  const live = await db.healthChallenge.count({
    where: {
      kind: "clinic",
      cancelledAt: null,
      endDate: { gte: new Date(`${today}T00:00:00Z`) },
      ...(r.clinicId
        ? { clinicId: r.clinicId }
        : { doctorProfileId: r.doctorProfileId }),
    },
  });
  if (live >= MAX_RUN_CHALLENGES)
    throw new AuthorizationError(
      "CHALLENGE_LIMIT",
      `You can run up to ${MAX_RUN_CHALLENGES} challenges at a time.`,
      409,
    );
  const c = await db.healthChallenge.create({
    data: {
      templateKey: t.key,
      days,
      startDate: new Date(`${start}T00:00:00Z`),
      endDate: new Date(`${addDays(start, days - 1)}T00:00:00Z`),
      kind: "clinic",
      createdByUserId: userId,
      doctorProfileId: r.doctorProfileId,
      clinicId: r.clinicId,
    },
  });
  return { id: c.id };
}

export async function stopRunChallenge(
  db: PrismaClient,
  userId: string,
  scope: ChallengeScope,
  id: string,
) {
  const r = await runner(db, userId, scope);
  const c = await db.healthChallenge.findUnique({ where: { id } });
  const mine =
    c &&
    c.kind === "clinic" &&
    (r.clinicId
      ? c.clinicId === r.clinicId
      : c.doctorProfileId === r.doctorProfileId);
  if (!c || !mine)
    throw new AuthorizationError("NOT_FOUND", "Challenge not found.", 404);
  await db.healthChallenge.update({
    where: { id },
    data: { cancelledAt: c.cancelledAt ?? new Date() },
  });
  return { stopped: true };
}
