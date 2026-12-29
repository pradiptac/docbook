import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { istWallToUtc, utcToIstParts } from "../appointments/time";
import { RECORD_MAX_BYTES } from "./health-record";
import { notifyUser } from "./inbox";
import {
  procedureTemplate,
  type RecoveryNote,
  type ReviewKind,
} from "./procedure-library";
import {
  recordStoreForKey,
  recordStoreForUpload,
} from "../storage/record-store";
import { safeUpload } from "../storage/upload-safety";

/**
 * Plan J2: recovery at home. A short daily check-in for the days the doctor
 * set (pain, fever, bleeding, swelling, an optional wound photo). Warning
 * signs tell the patient to call the clinic straight away and alert the
 * doctor. A day-by-day "what is normal" note, and a reminder to book the
 * review or stitch removal.
 */

export type WarnReason =
  | "fever"
  | "bleeding"
  | "swelling"
  | "pain_high"
  | "pain_rising";

export const WARN_LABEL: Record<WarnReason, { en: string; hi: string }> = {
  fever: { en: "Fever", hi: "बुख़ार" },
  bleeding: { en: "A lot of bleeding", hi: "बहुत ख़ून आना" },
  swelling: {
    en: "Swelling or redness getting worse",
    hi: "सूजन या लाली बढ़ रही है",
  },
  pain_high: { en: "Severe pain", hi: "तेज़ दर्द" },
  pain_rising: { en: "Pain is getting worse", hi: "दर्द बढ़ रहा है" },
};

export const REVIEW_LABEL: Record<ReviewKind, { en: string; hi: string }> = {
  review: { en: "Review visit", hi: "जाँच के लिए मिलना" },
  stitches: { en: "Stitch removal", hi: "टाँके कटवाना" },
  dressing: { en: "Dressing change", hi: "पट्टी बदलवाना" },
  results: { en: "Results visit", hi: "नतीजे के लिए मिलना" },
};

const REVIEW_KINDS = Object.keys(REVIEW_LABEL) as ReviewKind[];
const BLEEDING = ["none", "some", "heavy"] as const;
const SWELLING = ["none", "same", "worse"] as const;
const PHOTO_MAX = 5 * 1024 * 1024;

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

const pad = (n: number) => String(n).padStart(2, "0");

function istDayNumber(d: Date): number {
  const p = utcToIstParts(d);
  return Math.round(Date.UTC(p.year, p.month - 1, p.day) / 86_400_000);
}

/** Pure: days since the procedure, by IST calendar day (0 = the day itself, negative = before). */
export function recoveryDay(scheduledAt: Date, now: Date): number {
  return istDayNumber(now) - istDayNumber(scheduledAt);
}

/** Pure: "dd/mm/yyyy" for the IST day `days` after `d`. */
export function istDatePlus(d: Date, days: number): string {
  const p = utcToIstParts(d);
  const x = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return `${pad(x.getUTCDate())}/${pad(x.getUTCMonth() + 1)}/${x.getUTCFullYear()}`;
}

/** Pure: the UTC instant of `minutes` past IST midnight on the day `days` after `d`. */
export function istAt(d: Date, days: number, minutes: number): Date {
  const p = utcToIstParts(d);
  const x = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return istWallToUtc(
    x.getUTCFullYear(),
    x.getUTCMonth() + 1,
    x.getUTCDate(),
    minutes,
  );
}

export type CheckinAnswers = {
  pain: number;
  fever: boolean;
  bleeding: (typeof BLEEDING)[number];
  swelling: (typeof SWELLING)[number];
};

/** Pure: the warning signs in a check-in. `prevPain` is the last earlier day's pain. */
export function warningSigns(
  a: CheckinAnswers,
  prevPain: number | null,
): WarnReason[] {
  const r: WarnReason[] = [];
  if (a.fever) r.push("fever");
  if (a.bleeding === "heavy") r.push("bleeding");
  if (a.swelling === "worse") r.push("swelling");
  if (a.pain >= 8) r.push("pain_high");
  else if (prevPain != null && a.pain - prevPain >= 3) r.push("pain_rising");
  return r;
}

/* ------------------------------------------------------------ plan settings */

export type RecoverySettings = {
  recoveryDays: number;
  reviewAfterDays: number | null;
  reviewKind: ReviewKind | null;
  expect: RecoveryNote[];
};

/** Validate the doctor's recovery settings. Hindi that no longer matches changed English is dropped. */
export function cleanRecovery(
  input: Record<string, unknown>,
  templateKey: string,
): RecoverySettings {
  const tpl = procedureTemplate(templateKey);
  const int = (v: unknown, max: number, label: string, fallback: number | null) => {
    if (v === undefined) return fallback;
    if (v === null || v === "") return null;
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < 0 || n > max)
      fail("VALIDATION_ERROR", `${label} must be 0 to ${max}.`);
    return n;
  };
  const recoveryDays =
    int(input.recoveryDays, 30, "Recovery check-in days", tpl?.recoveryDays ?? 0) ?? 0;
  let reviewAfterDays = int(
    input.reviewAfterDays,
    90,
    "Days until the review",
    tpl?.reviewAfterDays ?? null,
  );
  if (reviewAfterDays === 0) reviewAfterDays = null;
  const kindIn =
    input.reviewKind === undefined ? tpl?.reviewKind : input.reviewKind;
  const reviewKind =
    reviewAfterDays == null
      ? null
      : REVIEW_KINDS.includes(kindIn as ReviewKind)
        ? (kindIn as ReviewKind)
        : "review";
  const raw = input.expect === undefined ? (tpl?.expect ?? []) : input.expect;
  if (!Array.isArray(raw)) fail("VALIDATION_ERROR", "Recovery notes must be a list.");
  if (raw.length > 10) fail("VALIDATION_ERROR", "Keep it to 10 recovery notes.");
  const lib = new Map((tpl?.expect ?? []).map((e) => [e.id, e]));
  const seen = new Set<string>();
  const expect = raw
    .map((r, i) => {
      const e = (r ?? {}) as Record<string, unknown>;
      const text = String(e.text ?? "").trim();
      if (!text) return null;
      if (text.length > 400)
        fail("VALIDATION_ERROR", `Recovery note ${i + 1} is too long.`);
      let fromDay = Math.round(Number(e.fromDay ?? 0));
      let toDay = Math.round(Number(e.toDay ?? fromDay));
      if (!Number.isFinite(fromDay) || fromDay < 0) fromDay = 0;
      if (!Number.isFinite(toDay) || toDay < fromDay) toDay = fromDay;
      fromDay = Math.min(fromDay, 90);
      toDay = Math.min(toDay, 90);
      let id = String(e.id ?? "").replace(/[^a-z0-9_-]/gi, "").slice(0, 20);
      if (!id || seen.has(id)) id = `x${i + 1}`;
      seen.add(id);
      let textHi = String(e.textHi ?? "").trim() || null;
      const base = lib.get(id);
      if (base && text !== base.text && textHi === (base.textHi ?? null))
        textHi = null;
      return {
        id,
        fromDay,
        toDay,
        text,
        textHi: textHi && textHi.length <= 600 ? textHi : null,
      };
    })
    .filter((e) => e !== null) as RecoveryNote[];
  return { recoveryDays, reviewAfterDays, reviewKind, expect };
}

/* ------------------------------------------------------------ views */

type PlanLike = {
  id: string;
  title: string;
  status: string;
  scheduledAt: Date;
  recoveryDays: number;
  reviewAfterDays: number | null;
  reviewKind: string | null;
  expect: unknown;
};

type CheckinRow = {
  id: string;
  planId: string;
  day: number;
  pain: number;
  fever: boolean;
  bleeding: string;
  swelling: string;
  note: string | null;
  photoKey: string | null;
  warn: boolean;
  reasons: string[];
  createdAt: Date;
};

function readNotes(raw: unknown): RecoveryNote[] {
  return Array.isArray(raw) ? (raw as RecoveryNote[]) : [];
}

function checkinView(c: CheckinRow, scheduledAt: Date, lang: "en" | "hi") {
  return {
    id: c.id,
    day: c.day,
    date: istDatePlus(scheduledAt, c.day),
    pain: c.pain,
    fever: c.fever,
    bleeding: c.bleeding,
    swelling: c.swelling,
    note: c.note,
    photoUrl: c.photoKey ? `/api/v1/procedure-checkins/${c.id}/photo` : null,
    warn: c.warn,
    reasons: c.reasons.map(
      (r) => WARN_LABEL[r as WarnReason]?.[lang] ?? r,
    ),
  };
}

/** Pure-ish: the recovery picture for one plan, or null when there is nothing to show. */
export function recoveryView(
  p: PlanLike,
  checkins: CheckinRow[],
  lang: "en" | "hi",
  now: Date,
) {
  if (p.status === "cancelled" || p.scheduledAt > now) return null;
  const day = recoveryDay(p.scheduledAt, now);
  const active = p.recoveryDays > 0 && day <= p.recoveryDays;
  const review =
    p.reviewAfterDays != null
      ? {
          label:
            REVIEW_LABEL[(p.reviewKind as ReviewKind) ?? "review"]?.[lang] ??
            REVIEW_LABEL.review[lang],
          date: istDatePlus(p.scheduledAt, p.reviewAfterDays),
          daysLeft: p.reviewAfterDays - day,
        }
      : null;
  const reviewPending = !!review && review.daysLeft >= 0;
  if (!active && !reviewPending) return null;
  const notes = readNotes(p.expect);
  const today = notes.find((n) => day >= n.fromDay && day <= n.toDay);
  const mine = checkins
    .filter((c) => c.planId === p.id)
    .sort((a, b) => a.day - b.day);
  const todays = mine.find((c) => c.day === day) ?? null;
  return {
    day,
    days: p.recoveryDays,
    active,
    expectToday: today ? (lang === "hi" && today.textHi) || today.text : null,
    today: todays ? checkinView(todays, p.scheduledAt, lang) : null,
    checkins: mine.map((c) => checkinView(c, p.scheduledAt, lang)),
    review,
  };
}

export type RecoveryView = NonNullable<ReturnType<typeof recoveryView>>;

/** The check-ins for these plans, oldest first. */
export async function checkinsFor(db: PrismaClient, planIds: string[]) {
  if (!planIds.length) return [] as CheckinRow[];
  return (await db.procedureCheckin.findMany({
    where: { planId: { in: planIds } },
    orderBy: { day: "asc" },
  })) as CheckinRow[];
}

/** Doctor's summary: every check-in (with photos and warning signs) and where recovery stands. */
export function doctorRecovery(
  p: PlanLike,
  checkins: CheckinRow[],
  now: Date,
) {
  const mine = checkins.filter((c) => c.planId === p.id);
  if (p.recoveryDays <= 0 && !mine.length) return null;
  const day = p.scheduledAt > now ? null : recoveryDay(p.scheduledAt, now);
  return {
    day,
    days: p.recoveryDays,
    active:
      day != null && p.status !== "cancelled" && day <= p.recoveryDays,
    warnings: mine.filter((c) => c.warn).length,
    checkins: mine.map((c) => checkinView(c, p.scheduledAt, "en")),
  };
}

/* ------------------------------------------------------------ patient actions */

async function patientPlan(db: PrismaClient, userId: string, id: string) {
  const p = await db.procedurePlan.findFirst({
    where: { id, patientUserId: userId, sentAt: { not: null } },
  });
  if (!p) fail("NOT_FOUND", "Procedure plan not found.", 404);
  return p;
}

function openDay(
  p: { status: string; scheduledAt: Date; recoveryDays: number },
  now: Date,
) {
  if (p.status === "cancelled")
    fail("CONFLICT", "This procedure is cancelled.", 409);
  if (p.scheduledAt > now)
    fail("CONFLICT", "Check-ins start after the procedure.", 409);
  const day = recoveryDay(p.scheduledAt, now);
  if (p.recoveryDays <= 0 || day > p.recoveryDays)
    fail("CONFLICT", "The recovery check-ins for this procedure have ended.", 409);
  return day;
}

/** The clinic's phone for the visit the plan came from, when there is one. */
export async function clinicPhone(
  db: PrismaClient,
  appointmentId: string | null,
) {
  if (!appointmentId) return null;
  const a = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: { practiceLocation: { select: { contactPhone: true } } },
  });
  return a?.practiceLocation?.contactPhone ?? null;
}

/** Save today's check-in (or change it). Warning signs alert the doctor at once. */
export async function saveProcedureCheckin(
  db: PrismaClient,
  userId: string,
  planId: string,
  input: Record<string, unknown>,
  lang: "en" | "hi" = "en",
  now = new Date(),
) {
  const p = await patientPlan(db, userId, planId);
  const day = openDay(p, now);
  const pain = Math.round(Number(input.pain));
  if (!Number.isFinite(pain) || pain < 0 || pain > 10)
    fail("VALIDATION_ERROR", "Choose your pain from 0 to 10.");
  if (typeof input.fever !== "boolean")
    fail("VALIDATION_ERROR", "Tell us if you have a fever.");
  if (!BLEEDING.includes(input.bleeding as CheckinAnswers["bleeding"]))
    fail("VALIDATION_ERROR", "Tell us about any bleeding.");
  if (!SWELLING.includes(input.swelling as CheckinAnswers["swelling"]))
    fail("VALIDATION_ERROR", "Tell us about any swelling or redness.");
  const answers: CheckinAnswers = {
    pain,
    fever: input.fever,
    bleeding: input.bleeding as CheckinAnswers["bleeding"],
    swelling: input.swelling as CheckinAnswers["swelling"],
  };
  const prev = await db.procedureCheckin.findFirst({
    where: { planId, day: { lt: day } },
    orderBy: { day: "desc" },
    select: { pain: true },
  });
  const reasons = warningSigns(answers, prev?.pain ?? null);
  const note = String(input.note ?? "").trim().slice(0, 500) || null;
  const existing = await db.procedureCheckin.findUnique({
    where: { planId_day: { planId, day } },
  });
  const newReasons = reasons.filter(
    (r) => !existing?.alertedAt || !existing.reasons.includes(r),
  );
  const alert = reasons.length > 0 && newReasons.length > 0;
  const data = {
    ...answers,
    note,
    warn: reasons.length > 0,
    reasons,
    ...(alert ? { alertedAt: now } : {}),
  };
  const saved = await db.procedureCheckin.upsert({
    where: { planId_day: { planId, day } },
    create: { planId, day, ...data },
    update: data,
  });
  if (alert) {
    const patient = await db.user.findUnique({
      where: { id: p.patientUserId },
      select: { name: true },
    });
    const member = p.familyMemberId
      ? await db.patientFamilyMember.findUnique({
          where: { id: p.familyMemberId },
          select: { fullName: true, relationship: true },
        })
      : null;
    const who =
      member && member.relationship !== "SELF"
        ? member.fullName
        : (patient?.name ?? "A patient");
    await notifyUser(db, {
      userId: p.doctorUserId,
      kind: "health",
      title: `Warning sign: ${who}, day ${day} after ${p.title}`,
      body: `${reasons.map((r) => WARN_LABEL[r].en).join(", ")}. Pain ${pain}/10.${note ? ` "${note}"` : ""} They were asked to call the clinic.`,
      href: `/doctor/procedures#${p.id}`,
    });
  }
  return {
    checkin: checkinView(saved as CheckinRow, p.scheduledAt, lang),
    phone: reasons.length ? await clinicPhone(db, p.appointmentId) : null,
    doctorTold: reasons.length > 0,
  };
}

/** Add a wound photo to today's check-in (JPG, PNG or WebP up to 5 MB). Replaces an earlier one. */
export async function attachCheckinPhoto(
  db: PrismaClient,
  userId: string,
  planId: string,
  file: { body: Buffer },
  lang: "en" | "hi" = "en",
  now = new Date(),
) {
  const p = await patientPlan(db, userId, planId);
  const day = openDay(p, now);
  const c = await db.procedureCheckin.findUnique({
    where: { planId_day: { planId, day } },
  });
  if (!c) fail("CONFLICT", "Save today's check-in first.", 409);
  if (file.body.byteLength > Math.min(PHOTO_MAX, RECORD_MAX_BYTES))
    fail("FILE_TOO_LARGE", "Photos can be up to 5 MB.", 413);
  const { body: safeBody, contentType } = await safeUpload(file);
  if (!contentType.startsWith("image/"))
    fail("UNSUPPORTED_FILE", "Send a photo (JPG, PNG or WebP).", 415);
  const { store, folder } = await recordStoreForUpload(db, "other");
  const stored = await store.put({
    folder: `${folder}/procedures/${planId}`,
    fileName: `day-${day}-${now.getTime()}.${contentType.split("/")[1]?.replace("jpeg", "jpg") ?? "img"}`,
    contentType,
    body: safeBody,
  });
  const saved = await db.procedureCheckin.update({
    where: { id: c.id },
    data: { photoKey: stored.objectKey, photoType: contentType },
  });
  if (c.photoKey)
    await (await recordStoreForKey(db, c.photoKey))
      .delete(c.photoKey)
      .catch(() => undefined);
  return { checkin: checkinView(saved as CheckinRow, p.scheduledAt, lang) };
}

/** A check-in photo, for the patient or the doctor who planned the procedure. */
export async function readCheckinPhoto(
  db: PrismaClient,
  userId: string,
  checkinId: string,
) {
  const c = await db.procedureCheckin.findUnique({
    where: { id: checkinId },
    select: {
      photoKey: true,
      photoType: true,
      plan: { select: { patientUserId: true, doctorUserId: true } },
    },
  });
  if (
    !c?.photoKey ||
    (c.plan.patientUserId !== userId && c.plan.doctorUserId !== userId)
  )
    fail("NOT_FOUND", "Photo not found.", 404);
  const body = await (await recordStoreForKey(db, c.photoKey)).get(c.photoKey);
  return { body, contentType: c.photoType ?? "image/jpeg" };
}

/* ------------------------------------------------------------ sweep */

async function claim(db: PrismaClient, userId: string, key: string) {
  const r = await db.patientMoment.createMany({
    data: [{ userId, key, notifiedAt: new Date() }],
    skipDuplicates: true,
  });
  return r.count > 0;
}

/**
 * Recovery reminders: at 6 pm IST on each recovery day (from day 1) without a
 * check-in, and at 10 am two days before the review or stitch removal (never
 * before the procedure). Each goes once.
 */
export async function sendRecoveryReminders(db: PrismaClient, now = new Date()) {
  const plans = await db.procedurePlan.findMany({
    where: {
      status: { not: "cancelled" },
      sentAt: { not: null },
      scheduledAt: { lte: now, gte: new Date(now.getTime() - 95 * 86_400_000) },
      OR: [{ recoveryDays: { gt: 0 } }, { reviewAfterDays: { not: null } }],
    },
    select: {
      id: true,
      patientUserId: true,
      doctorUserId: true,
      title: true,
      scheduledAt: true,
      recoveryDays: true,
      reviewAfterDays: true,
      reviewKind: true,
    },
    take: 1000,
  });
  let sent = 0;
  for (const p of plans) {
    const day = recoveryDay(p.scheduledAt, now);
    if (
      day >= 1 &&
      day <= p.recoveryDays &&
      now >= istAt(p.scheduledAt, day, 18 * 60)
    ) {
      const done = await db.procedureCheckin.count({
        where: { planId: p.id, day },
      });
      if (
        !done &&
        (await claim(db, p.patientUserId, `proc:${p.id}:checkin:${day}`))
      ) {
        await notifyUser(db, {
          userId: p.patientUserId,
          kind: "health",
          title: `How are you feeling today? Day ${day} after your ${p.title}`,
          body: "A 1-minute check-in helps your doctor see how you are healing.",
          href: `/patient/procedures#${p.id}`,
        });
        sent++;
      }
    }
    if (p.reviewAfterDays != null && day <= p.reviewAfterDays) {
      const at = istAt(p.scheduledAt, Math.max(0, p.reviewAfterDays - 2), 10 * 60);
      if (now >= at && now >= p.scheduledAt) {
        if (await claim(db, p.patientUserId, `proc:${p.id}:review`)) {
          const doc = await db.doctorProfile.findUnique({
            where: { userId: p.doctorUserId },
            select: { slug: true },
          });
          const label =
            REVIEW_LABEL[(p.reviewKind as ReviewKind) ?? "review"]?.en ??
            "Review visit";
          await notifyUser(db, {
            userId: p.patientUserId,
            kind: "reminder",
            title: `Time to book your ${label.toLowerCase()}`,
            body: `After your ${p.title}, it is due on ${istDatePlus(p.scheduledAt, p.reviewAfterDays)}. If you have already booked, you can ignore this.`,
            href: doc ? `/book/${doc.slug}` : `/patient/procedures#${p.id}`,
          });
          sent++;
        }
      }
    }
  }
  return { recoveryReminders: sent };
}
