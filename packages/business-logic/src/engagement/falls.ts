import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { assertCaregiver } from "./caregivers";
import {
  careHelpersOf,
  clockLabel,
  istMinuteOf,
  personFirstName,
} from "./daily-checkin";
import { exerciseByKey, exerciseTemplate } from "./exercise-library";
import { dayLabel, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";

/**
 * Plan M2: falls and home safety for an older person. A short fall log (by
 * them or a caregiver), a room-by-room home safety checklist, a yearly
 * fall-risk check using the CDC STEADI "Stay Independent" questions, and a
 * nudge towards the balance exercises when the risk looks higher.
 */

export const FALL_PLACES = [
  "bathroom",
  "bedroom",
  "stairs",
  "kitchen",
  "living",
  "outside",
  "other",
] as const;
export type FallPlace = (typeof FALL_PLACES)[number];

export const FALL_PLACE_LABEL: Record<FallPlace, string> = {
  bathroom: "Bathroom",
  bedroom: "Bedroom",
  stairs: "Stairs",
  kitchen: "Kitchen",
  living: "Living room",
  outside: "Outside",
  other: "Somewhere else",
};

export const FALL_HURT = ["none", "minor", "care"] as const;
export type FallHurt = (typeof FALL_HURT)[number];

export const FALL_HURT_LABEL: Record<FallHurt, string> = {
  none: "Not hurt",
  minor: "Small hurt (bruise or scrape)",
  care: "Needed a doctor or hospital",
};

export type SafetyRoom =
  "floors" | "bathroom" | "stairs" | "bedroom" | "kitchen" | "help";

export const SAFETY_ROOMS: {
  key: SafetyRoom;
  label: string;
  labelHi: string;
}[] = [
  { key: "floors", label: "Floors and paths", labelHi: "फ़र्श और रास्ते" },
  { key: "bathroom", label: "Bathroom", labelHi: "बाथरूम" },
  { key: "stairs", label: "Stairs and steps", labelHi: "सीढ़ियाँ" },
  { key: "bedroom", label: "Bedroom", labelHi: "सोने का कमरा" },
  { key: "kitchen", label: "Kitchen", labelHi: "रसोई" },
  { key: "help", label: "Getting help", labelHi: "मदद पाना" },
];

/** Each item is phrased so that "yes" is the safe answer. */
export const SAFETY_ITEMS: {
  key: string;
  room: SafetyRoom;
  text: string;
  textHi: string;
}[] = [
  {
    key: "clear_paths",
    room: "floors",
    text: "Walkways are clear of wires, clutter and things on the floor",
    textHi: "चलने के रास्ते में तार, सामान या फ़र्श पर कुछ पड़ा नहीं है",
  },
  {
    key: "rugs",
    room: "floors",
    text: "Loose rugs and mats are removed or stuck down",
    textHi: "ढीली दरी और पायदान हटा दिए गए हैं या चिपका दिए गए हैं",
  },
  {
    key: "wet_floor",
    room: "floors",
    text: "Spills and wet floors are wiped up straight away",
    textHi: "गिरा पानी और गीला फ़र्श तुरंत पोंछ दिया जाता है",
  },
  {
    key: "grab_bars",
    room: "bathroom",
    text: "There are grab bars next to the toilet and in the bath area",
    textHi: "शौचालय के पास और नहाने की जगह पर पकड़ने के लिए रॉड लगी है",
  },
  {
    key: "non_slip",
    room: "bathroom",
    text: "There is a non-slip mat in the bath or shower area",
    textHi: "नहाने की जगह पर फिसलन-रोधी चटाई है",
  },
  {
    key: "bath_seat",
    room: "bathroom",
    text: "A stool or seat is used for bathing if standing is hard",
    textHi: "खड़े रहना मुश्किल हो तो नहाने के लिए स्टूल या कुर्सी है",
  },
  {
    key: "stair_rails",
    room: "stairs",
    text: "Stairs have firm hand rails on both sides",
    textHi: "सीढ़ियों के दोनों ओर मज़बूत रेलिंग है",
  },
  {
    key: "stair_light",
    room: "stairs",
    text: "Stairs are well lit, with a switch at the top and bottom",
    textHi: "सीढ़ियों पर अच्छी रोशनी है, ऊपर और नीचे स्विच है",
  },
  {
    key: "night_light",
    room: "bedroom",
    text: "A night light lights the way from bed to the toilet",
    textHi: "बिस्तर से शौचालय तक रात में रोशनी रहती है",
  },
  {
    key: "lamp_reach",
    room: "bedroom",
    text: "A lamp or switch can be reached from the bed",
    textHi: "बिस्तर से लैंप या स्विच तक हाथ पहुँचता है",
  },
  {
    key: "bed_height",
    room: "bedroom",
    text: "The bed is at a height that makes it easy to get in and out",
    textHi: "बिस्तर की ऊँचाई ऐसी है कि चढ़ना-उतरना आसान है",
  },
  {
    key: "shelves",
    room: "kitchen",
    text: "Things used every day are on low shelves, no climbing needed",
    textHi: "रोज़ का सामान नीचे की अलमारी में है, चढ़ने की ज़रूरत नहीं",
  },
  {
    key: "footwear",
    room: "kitchen",
    text: "Firm shoes or slippers with a good grip are worn at home",
    textHi: "घर में अच्छी पकड़ वाले मज़बूत जूते या चप्पल पहनी जाती है",
  },
  {
    key: "phone_reach",
    room: "help",
    text: "A phone can be reached from the floor or kept in a pocket",
    textHi: "फ़ोन फ़र्श से भी पहुँच में है या जेब में रहता है",
  },
  {
    key: "numbers",
    room: "help",
    text: "Family and emergency numbers (108) are written near the phone",
    textHi: "परिवार और आपातकालीन नंबर (108) फ़ोन के पास लिखे हैं",
  },
];

export type SafetyAnswer = "yes" | "no" | "na";

/** CDC STEADI "Stay Independent" questions. A score of 4 or more means a higher fall risk. */
export const RISK_QUESTIONS: {
  key: string;
  points: number;
  text: string;
  textHi: string;
  /** Plain English for the doctor's brief. */
  short: string;
}[] = [
  {
    key: "fell",
    points: 2,
    text: "I have fallen in the past year",
    textHi: "पिछले एक साल में मैं गिरा/गिरी हूँ",
    short: "fell in the past year",
  },
  {
    key: "aid",
    points: 2,
    text: "I use, or have been told to use, a stick or walker to get around safely",
    textHi: "मैं छड़ी या वॉकर इस्तेमाल करता/करती हूँ, या मुझे ऐसा करने को कहा गया है",
    short: "uses or was advised a stick or walker",
  },
  {
    key: "unsteady",
    points: 1,
    text: "Sometimes I feel unsteady when I am walking",
    textHi: "चलते समय कभी-कभी मैं डगमगाता/डगमगाती हूँ",
    short: "unsteady walking",
  },
  {
    key: "furniture",
    points: 1,
    text: "I hold on to furniture to steady myself when walking at home",
    textHi: "घर में चलते समय सहारे के लिए फ़र्नीचर पकड़ता/पकड़ती हूँ",
    short: "holds furniture at home",
  },
  {
    key: "worried",
    points: 1,
    text: "I am worried about falling",
    textHi: "मुझे गिरने की चिंता रहती है",
    short: "worried about falling",
  },
  {
    key: "push_up",
    points: 1,
    text: "I need to push with my hands to stand up from a chair",
    textHi: "कुर्सी से उठने के लिए मुझे हाथों से ज़ोर लगाना पड़ता है",
    short: "pushes up from a chair",
  },
  {
    key: "curb",
    points: 1,
    text: "I have some trouble stepping up onto a kerb or step",
    textHi: "फ़ुटपाथ या सीढ़ी पर चढ़ने में थोड़ी परेशानी होती है",
    short: "trouble with kerbs",
  },
  {
    key: "toilet",
    points: 1,
    text: "I often have to rush to the toilet",
    textHi: "मुझे अक्सर जल्दी-जल्दी शौचालय जाना पड़ता है",
    short: "rushes to the toilet",
  },
  {
    key: "feet",
    points: 1,
    text: "I have lost some feeling in my feet",
    textHi: "मेरे पैरों में सुन्नपन है",
    short: "less feeling in feet",
  },
  {
    key: "dizzy_meds",
    points: 1,
    text: "I take medicine that sometimes makes me light-headed or more tired than usual",
    textHi: "मैं ऐसी दवा लेता/लेती हूँ जिससे कभी चक्कर या ज़्यादा थकान होती है",
    short: "medicine that causes light-headedness",
  },
  {
    key: "sleep_meds",
    points: 1,
    text: "I take medicine to help me sleep or to lift my mood",
    textHi: "मैं नींद या मन ठीक करने की दवा लेता/लेती हूँ",
    short: "sleep or mood medicine",
  },
  {
    key: "sad",
    points: 1,
    text: "I often feel sad or low",
    textHi: "मैं अक्सर उदास रहता/रहती हूँ",
    short: "often low",
  },
];

export const RISK_CUT = 4;
/** A fall-risk check is due again after this many days. */
export const RISK_EVERY_DAYS = 365;
export const BALANCE_TEMPLATE = "balance_falls";

const PLACE_SET = new Set<string>(FALL_PLACES);
const HURT_SET = new Set<string>(FALL_HURT);
const SAFETY_KEYS = new Set(SAFETY_ITEMS.map((i) => i.key));
const RISK_BY_KEY = new Map(RISK_QUESTIONS.map((q) => [q.key, q]));

/** Score of a set of "yes" answers. */
export function riskScore(yes: string[]): number {
  return [...new Set(yes)].reduce(
    (n, k) => n + (RISK_BY_KEY.get(k)?.points ?? 0),
    0,
  );
}

/** Answers that are kept: known items, yes | no | na. */
export function readSafetyAnswers(raw: unknown): Record<string, SafetyAnswer> {
  const out: Record<string, SafetyAnswer> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>))
    if (SAFETY_KEYS.has(k) && (v === "yes" || v === "no" || v === "na"))
      out[k] = v;
  return out;
}

/** How far the checklist has got: answered, safe and items still to fix. */
export function safetyProgress(answers: Record<string, SafetyAnswer>) {
  const items = SAFETY_ITEMS.filter((i) => answers[i.key] !== "na");
  const answered = SAFETY_ITEMS.filter((i) => answers[i.key]).length;
  const safe = items.filter((i) => answers[i.key] === "yes").length;
  const toFix = items.filter((i) => answers[i.key] === "no").map((i) => i.key);
  return {
    answered,
    total: SAFETY_ITEMS.length,
    safe,
    of: items.length,
    toFix,
  };
}

/** `{ day?, minute?, place, hurt?, gotUp?, note? }` → a clean fall, or a 400. */
export function readFall(
  input: {
    day?: unknown;
    minute?: unknown;
    place?: unknown;
    hurt?: unknown;
    gotUp?: unknown;
    note?: unknown;
  },
  today: string,
) {
  const bad = (m: string) => new AuthorizationError("VALIDATION_ERROR", m, 400);
  const place = String(input.place ?? "");
  if (!PLACE_SET.has(place)) throw bad("Pick where the fall happened.");
  const hurt = input.hurt == null ? "none" : String(input.hurt);
  if (!HURT_SET.has(hurt)) throw bad("Pick how bad the hurt was.");
  const day = input.day == null || input.day === "" ? today : String(input.day);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw bad("Pick the day of the fall.");
  if (day > today) throw bad("The fall can't be in the future.");
  if (day < exAddDays(today, -366))
    throw bad("Only falls in the last year can be noted.");
  let minute: number | null = null;
  if (input.minute != null && input.minute !== "") {
    const m = Number(input.minute);
    if (!Number.isInteger(m) || m < 0 || m >= 24 * 60)
      throw bad("Pick a time of day.");
    minute = m;
  }
  const note =
    typeof input.note === "string" && input.note.trim()
      ? input.note.trim().slice(0, 300)
      : null;
  return {
    day,
    minute,
    place: place as FallPlace,
    hurt: hurt as FallHurt,
    gotUp: input.gotUp !== false,
    note,
  };
}

async function fallsView(
  db: PrismaClient,
  userId: string,
  viewerUserId: string,
  now: Date,
) {
  const today = exIstDay(now);
  const yearAgo = exAddDays(today, -365);
  const [person, falls, safety, checks, helpers, plan] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.fallEvent.findMany({
      where: { userId, day: { gte: exAddDays(today, -730) } },
      orderBy: [{ day: "desc" }, { createdAt: "desc" }],
      take: 50,
    }),
    db.homeSafety.findUnique({ where: { userId } }),
    db.fallRiskCheck.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    careHelpersOf(db, userId),
    db.exercisePlan.findFirst({
      where: {
        patientUserId: userId,
        familyMemberId: null,
        templateKey: BALANCE_TEMPLATE,
        status: "active",
        sentAt: { not: null },
      },
      select: { id: true },
    }),
  ]);
  const byIds = [...new Set(falls.map((f) => f.byUserId))];
  const byUsers = byIds.length
    ? await db.user.findMany({
        where: { id: { in: byIds } },
        select: { id: true, name: true },
      })
    : [];
  const byName = new Map(byUsers.map((u) => [u.id, u.name ?? "Family"]));
  const answers = readSafetyAnswers(safety?.answers);
  const progress = safetyProgress(answers);
  const last = checks[0];
  const lastDay = last ? exIstDay(last.createdAt) : null;
  const fallsYear = falls.filter((f) => f.day >= yearAgo).length;
  const atRisk = last ? last.score >= RISK_CUT : false;
  const template = exerciseTemplate(BALANCE_TEMPLATE);
  return {
    name: person?.name ?? "",
    firstName: personFirstName(person?.name),
    self: userId === viewerUserId,
    today,
    todayLabel: dayLabel(today),
    falls: falls.map((f) => ({
      id: f.id,
      day: f.day,
      dayLabel: dayLabel(f.day),
      timeLabel: f.minute == null ? null : clockLabel(f.minute),
      place: f.place as FallPlace,
      placeLabel: FALL_PLACE_LABEL[f.place as FallPlace] ?? f.place,
      hurt: f.hurt as FallHurt,
      hurtLabel: FALL_HURT_LABEL[f.hurt as FallHurt] ?? f.hurt,
      gotUp: f.gotUp,
      note: f.note,
      byName:
        f.byUserId === userId ? null : (byName.get(f.byUserId) ?? "Family"),
      byMe: f.byUserId === viewerUserId,
    })),
    fallsYear,
    safety: {
      answers,
      ...progress,
      updatedLabel: safety ? dayLabel(exIstDay(safety.updatedAt)) : null,
    },
    risk: {
      last: last
        ? {
            score: last.score,
            atRisk,
            dayLabel: dayLabel(lastDay!),
            yes: last.yes,
          }
        : null,
      due: !lastDay || exAddDays(lastDay, RISK_EVERY_DAYS) <= today,
      nextLabel: lastDay ? dayLabel(exAddDays(lastDay, RISK_EVERY_DAYS)) : null,
      history: checks.map((c) => ({
        score: c.score,
        dayLabel: dayLabel(exIstDay(c.createdAt)),
      })),
    },
    balance: {
      suggest: atRisk || fallsYear > 0,
      hasPlan: Boolean(plan),
      title: template?.title ?? "Balance and fall prevention",
      titleHi: template?.titleHi ?? "",
      exercises: (template?.items ?? [])
        .map((i) => exerciseByKey(i.key))
        .filter((e): e is NonNullable<typeof e> => Boolean(e))
        .map((e) => ({ key: e.key, title: e.title, titleHi: e.titleHi })),
    },
    helpers: helpers.map((h) => ({ name: h.name, relation: h.relation })),
    places: FALL_PLACES.map((k) => ({ key: k, label: FALL_PLACE_LABEL[k] })),
    hurts: FALL_HURT.map((k) => ({ key: k, label: FALL_HURT_LABEL[k] })),
    rooms: SAFETY_ROOMS,
    items: SAFETY_ITEMS,
    questions: RISK_QUESTIONS.map(({ key, points, text, textHi }) => ({
      key,
      points,
      text,
      textHi,
    })),
    riskCut: RISK_CUT,
  };
}

export type FallsView = Awaited<ReturnType<typeof fallsView>>;

export async function myFalls(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  return fallsView(db, userId, userId, now);
}

export async function caringFalls(
  db: PrismaClient,
  caregiverUserId: string,
  linkId: string,
  now = new Date(),
) {
  const { patient } = await assertCaregiver(db, caregiverUserId, linkId);
  return fallsView(db, patient.id, caregiverUserId, now);
}

async function saveFall(
  db: PrismaClient,
  userId: string,
  byUserId: string,
  input: Parameters<typeof readFall>[0],
  now: Date,
) {
  const today = exIstDay(now);
  const f = readFall(input, today);
  await db.fallEvent.create({ data: { userId, byUserId, ...f } });
  // Tell the family (everyone but whoever noted it).
  const helpers = (await careHelpersOf(db, userId)).filter(
    (h) => h.userId !== byUserId,
  );
  if (!helpers.length) return;
  const person = await db.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  const who = personFirstName(person?.name);
  const serious = f.hurt === "care" || !f.gotUp;
  const when = f.day === today ? "today" : `on ${dayLabel(f.day)}`;
  for (const h of helpers)
    await notifyUser(
      db,
      {
        userId: h.userId,
        kind: "health",
        title: `${who} had a fall ${when}`,
        body: [
          `In the ${FALL_PLACE_LABEL[f.place].toLowerCase()}.`,
          f.hurt === "none" ? "Not hurt." : `${FALL_HURT_LABEL[f.hurt]}.`,
          f.gotUp ? null : "Could not get up without help.",
          f.note ? `"${f.note}"` : null,
          serious
            ? "Please check on them today."
            : "A call may help them feel looked after.",
        ]
          .filter(Boolean)
          .join(" "),
        href: `/patient/caring/${h.linkId}/falls`,
      },
      { now, push: true },
    ).catch(() => null);
}

/** Remove a fall noted by mistake: only whoever noted it can. */
async function removeFall(
  db: PrismaClient,
  userId: string,
  viewerUserId: string,
  fallId: string,
) {
  const r = await db.fallEvent.deleteMany({
    where: { id: fallId, userId, byUserId: viewerUserId },
  });
  if (!r.count)
    throw new AuthorizationError("NOT_FOUND", "That fall wasn't found.", 404);
}

async function saveSafety(
  db: PrismaClient,
  userId: string,
  byUserId: string,
  raw: unknown,
) {
  const answers = readSafetyAnswers(raw);
  await db.homeSafety.upsert({
    where: { userId },
    create: { userId, byUserId, answers },
    update: { byUserId, answers },
  });
}

async function saveRisk(
  db: PrismaClient,
  userId: string,
  byUserId: string,
  raw: unknown,
) {
  if (!Array.isArray(raw))
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Send the questions answered yes.",
      400,
    );
  const yes = [...new Set(raw.map(String))].filter((k) => RISK_BY_KEY.has(k));
  await db.fallRiskCheck.create({
    data: { userId, byUserId, yes, score: riskScore(yes) },
  });
}

type FallsAction = {
  action?: unknown;
  fall?: Parameters<typeof readFall>[0];
  fallId?: unknown;
  answers?: unknown;
  yes?: unknown;
};

async function act(
  db: PrismaClient,
  userId: string,
  viewerUserId: string,
  input: FallsAction,
  now: Date,
) {
  switch (input.action) {
    case "fall":
      await saveFall(db, userId, viewerUserId, input.fall ?? {}, now);
      break;
    case "removeFall":
      await removeFall(db, userId, viewerUserId, String(input.fallId ?? ""));
      break;
    case "safety":
      await saveSafety(db, userId, viewerUserId, input.answers);
      break;
    case "risk":
      await saveRisk(db, userId, viewerUserId, input.yes);
      break;
    default:
      throw new AuthorizationError("VALIDATION_ERROR", "Unknown action.", 400);
  }
  return fallsView(db, userId, viewerUserId, now);
}

/** `{ action: "fall" | "removeFall" | "safety" | "risk", ... }` from the person. */
export async function updateMyFalls(
  db: PrismaClient,
  userId: string,
  input: FallsAction,
  now = new Date(),
) {
  return act(db, userId, userId, input, now);
}

/** The same, from a caregiver the person agreed to. */
export async function updateCaringFalls(
  db: PrismaClient,
  caregiverUserId: string,
  linkId: string,
  input: FallsAction,
  now = new Date(),
) {
  const { patient } = await assertCaregiver(db, caregiverUserId, linkId);
  return act(db, patient.id, caregiverUserId, input, now);
}

/**
 * Sweep step: once a year, between 10 am and 6 pm, ask people who use the
 * daily check-in (for a week or more) to take the fall-risk check.
 */
export async function sendFallRiskReminders(
  db: PrismaClient,
  now = new Date(),
) {
  const minute = istMinuteOf(now);
  if (minute < 10 * 60 || minute >= 18 * 60) return { fallRiskReminders: 0 };
  const today = exIstDay(now);
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
  let sent = 0;
  let cursor: string | undefined;
  // Pages in id order so everyone is reached, however many there are.
  for (;;) {
    const setups = await db.dailyCheckin.findMany({
      where: { active: true, createdAt: { lte: weekAgo } },
      select: { id: true, userId: true },
      orderBy: { id: "asc" },
      take: 2000,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (!setups.length) break;
    sent += await fallRiskRemindersFor(db, setups, today, now);
    if (setups.length < 2000) break;
    cursor = setups[setups.length - 1]!.id;
  }
  return { fallRiskReminders: sent };
}

async function fallRiskRemindersFor(
  db: PrismaClient,
  setups: { userId: string }[],
  today: string,
  now: Date,
) {
  const since = new Date(now.getTime() - RISK_EVERY_DAYS * 86_400_000);
  const recent = new Set(
    (
      await db.fallRiskCheck.findMany({
        where: {
          userId: { in: setups.map((s) => s.userId) },
          createdAt: { gt: since },
        },
        select: { userId: true },
      })
    ).map((r) => r.userId),
  );
  let sent = 0;
  for (const s of setups) {
    if (recent.has(s.userId)) continue;
    const claimed = await db.patientMoment.createMany({
      data: [
        { userId: s.userId, key: `frk:${today.slice(0, 4)}`, notifiedAt: now },
      ],
      skipDuplicates: true,
    });
    if (!claimed.count) continue;
    await notifyUser(
      db,
      {
        userId: s.userId,
        kind: "reminder",
        title: "A two-minute check to help you stay steady",
        body: "Answer 12 short yes-or-no questions about balance and walking. It helps you and your doctor spot ways to prevent a fall.",
        href: "/patient/falls",
      },
      { now, push: true },
    ).catch(() => null);
    sent++;
  }
  return sent;
}

/** Pre-visit brief: falls in the last year and the latest fall-risk check. */
export async function fallsForVisit(
  db: PrismaClient,
  appt: {
    patientUserId: string;
    familyMemberId: string | null;
    startsAt: Date;
  },
): Promise<{ tone: "info" | "warn" | "good"; text: string }[]> {
  if (appt.familyMemberId) return [];
  const end = exIstDay(appt.startsAt);
  const [falls, check] = await Promise.all([
    db.fallEvent.findMany({
      where: {
        userId: appt.patientUserId,
        day: { gte: exAddDays(end, -365), lte: end },
      },
      orderBy: { day: "desc" },
    }),
    db.fallRiskCheck.findFirst({
      where: { userId: appt.patientUserId, createdAt: { lte: appt.startsAt } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const out: { tone: "info" | "warn" | "good"; text: string }[] = [];
  if (falls.length) {
    const places = [
      ...new Set(
        falls.map((f) =>
          (FALL_PLACE_LABEL[f.place as FallPlace] ?? f.place).toLowerCase(),
        ),
      ),
    ];
    const hurt = falls.filter((f) => f.hurt === "care").length;
    const stuck = falls.filter((f) => !f.gotUp).length;
    out.push({
      tone: "warn",
      text: [
        `${falls.length} fall${falls.length > 1 ? "s" : ""} in the last year (latest ${dayLabel(falls[0]!.day)}; ${places.join(", ")})`,
        hurt ? `${hurt} needed medical care` : null,
        stuck ? `${stuck} couldn't get up alone` : null,
      ]
        .filter(Boolean)
        .join("; "),
    });
  }
  if (check) {
    const why = check.yes
      .map((k) => RISK_BY_KEY.get(k)?.short)
      .filter(Boolean)
      .slice(0, 4);
    out.push({
      tone: check.score >= RISK_CUT ? "warn" : "good",
      text: `Fall-risk check ${dayLabel(exIstDay(check.createdAt))}: ${check.score} of 14${check.score >= RISK_CUT ? ", higher risk" : ""}${why.length ? ` (${why.join(", ")})` : ""}`,
    });
  }
  return out;
}
