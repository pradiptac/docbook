import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { bmiLevel, bpLevel } from "./health-checks";
import {
  eventWhenLabel,
  hostOf,
  lockEvent,
  ownEvent,
  randomCode,
  readSessions,
  sessionLabel,
  type EventHostAs,
  type EventKind,
  type EventRow,
  type EventSession,
  type Host,
  type SignupStatus,
} from "./health-events";
import { notifyUser } from "./inbox";

/**
 * Plan K2: the camp desk on the day. The host checks people in by the code on
 * their booking (typed or scanned from the QR), adds walk-ins, and enters
 * readings: BP, sugar, height and weight (BMI is worked out). With the
 * person's agreement the readings go on their Docbook health record. A
 * reading outside the usual range is marked gently, and the patient is asked
 * to book a follow-up.
 */

const HOUR = 3_600_000;
const IST_MS = 5.5 * HOUR;

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

// ---------------------------------------------------------------------------
// Pure helpers

export type SugarContext = "fasting" | "after_meal" | "random";
export const SUGAR_CONTEXTS: SugarContext[] = [
  "fasting",
  "after_meal",
  "random",
];
export const SUGAR_CONTEXT_LABEL: Record<SugarContext, string> = {
  fasting: "Fasting",
  after_meal: "After a meal",
  random: "Any time",
};
export type SugarLevel = "low" | "normal" | "raised" | "high";

/** Pure: sugar band in mg/dL (fasting 100 and 126; otherwise 140 and 200; under 70 is low). */
export function sugarLevel(v: number, ctx: SugarContext): SugarLevel {
  if (v < 70) return "low";
  const [raised, high] = ctx === "fasting" ? [100, 126] : [140, 200];
  if (v >= high) return "high";
  if (v >= raised) return "raised";
  return "normal";
}

/** Pure: BMI to one decimal place. */
export function bmiOf(heightCm: number, weightKg: number): number {
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

export type ReadingFlag = {
  kind: "bp" | "sugar" | "bmi";
  /** 1 = worth keeping an eye on, 2 = see a doctor soon. */
  tone: 1 | 2;
  label: string;
};

/** Pure: readings outside the usual range, worded calmly. */
export function readingFlags(r: {
  systolic?: number | null;
  diastolic?: number | null;
  sugar?: number | null;
  sugarContext?: string | null;
  bmi?: number | null;
}): ReadingFlag[] {
  const out: ReadingFlag[] = [];
  if (r.systolic != null && r.diastolic != null) {
    const l = bpLevel(r.systolic, r.diastolic);
    if (l === "high" || l === "veryHigh")
      out.push({ kind: "bp", tone: 2, label: "BP higher than usual" });
    else if (l === "raised")
      out.push({ kind: "bp", tone: 1, label: "BP a little high" });
    else if (l === "low")
      out.push({ kind: "bp", tone: 1, label: "BP on the low side" });
  }
  if (r.sugar != null) {
    const ctx = (SUGAR_CONTEXTS as string[]).includes(r.sugarContext ?? "")
      ? (r.sugarContext as SugarContext)
      : "random";
    const l = sugarLevel(r.sugar, ctx);
    if (l === "high")
      out.push({ kind: "sugar", tone: 2, label: "Sugar higher than usual" });
    else if (l === "raised")
      out.push({ kind: "sugar", tone: 1, label: "Sugar a little high" });
    else if (l === "low")
      out.push({ kind: "sugar", tone: 2, label: "Sugar on the low side" });
  }
  if (r.bmi != null) {
    const l = bmiLevel(r.bmi);
    if (l === "obese")
      out.push({
        kind: "bmi",
        tone: 1,
        label: "Weight above the healthy range",
      });
    else if (l === "under")
      out.push({
        kind: "bmi",
        tone: 1,
        label: "Weight below the healthy range",
      });
  }
  return out;
}

const istDay = (d: Date) =>
  new Date(d.getTime() + IST_MS).toISOString().slice(0, 10);

/** Pure: the session held today (India time), if any. */
export function sessionToday(
  sessions: EventSession[],
  now: Date,
): EventSession | null {
  // A session running now counts even if it began before midnight.
  const running = sessions.find(
    (s) =>
      new Date(s.startsAt).getTime() <= now.getTime() &&
      now.getTime() <= new Date(s.endsAt).getTime(),
  );
  if (running) return running;
  const today = istDay(now);
  return sessions.find((s) => istDay(new Date(s.startsAt)) === today) ?? null;
}

/** Pure: a booking code as typed or scanned ("x2s v5s", a link ending in the code). */
export function normaliseCode(raw: string): string {
  const last =
    raw
      .trim()
      .split(/[/=?#]/)
      .pop() ?? "";
  return last.replace(/[\s-]/g, "").toUpperCase();
}

export type CampReadingInput = {
  systolic: number | null;
  diastolic: number | null;
  sugar: number | null;
  sugarContext: SugarContext | null;
  heightCm: number | null;
  weightKg: number | null;
  note: string | null;
  consent: boolean;
};

function num(
  v: unknown,
  label: string,
  min: number,
  max: number,
  int = true,
): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  if (
    !Number.isFinite(n) ||
    (int && !Number.isInteger(n)) ||
    n < min ||
    n > max
  )
    fail("READING_INVALID", `${label} should be between ${min} and ${max}.`);
  return int ? n : Math.round(n * 10) / 10;
}

/** Pure: check the readings typed at the desk. */
export function validateCampReading(raw: unknown): CampReadingInput {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const systolic = num(r.systolic, "Upper BP (systolic)", 60, 260);
  const diastolic = num(r.diastolic, "Lower BP (diastolic)", 30, 160);
  if ((systolic == null) !== (diastolic == null))
    fail("READING_INVALID", "Enter both BP numbers, like 120 over 80.");
  if (systolic != null && diastolic != null && systolic <= diastolic)
    fail(
      "READING_INVALID",
      "The upper BP number should be bigger than the lower one.",
    );
  const sugar = num(r.sugar, "Sugar", 20, 600);
  const ctxRaw = typeof r.sugarContext === "string" ? r.sugarContext : "";
  const sugarContext =
    sugar == null
      ? null
      : (SUGAR_CONTEXTS as string[]).includes(ctxRaw)
        ? (ctxRaw as SugarContext)
        : "random";
  const heightCm = num(r.heightCm, "Height", 50, 250, false);
  const weightKg = num(r.weightKg, "Weight", 2, 300, false);
  const note =
    typeof r.note === "string" && r.note.trim()
      ? r.note.trim().slice(0, 300)
      : null;
  if (systolic == null && sugar == null && heightCm == null && weightKg == null)
    fail("READING_INVALID", "Enter at least one reading.");
  return {
    systolic,
    diastolic,
    sugar,
    sugarContext,
    heightCm,
    weightKg,
    note,
    consent: r.consent === true,
  };
}

// ---------------------------------------------------------------------------
// Desk

export type CampReadingView = {
  systolic: number | null;
  diastolic: number | null;
  sugar: number | null;
  sugarContext: SugarContext | null;
  sugarContextLabel: string | null;
  heightCm: number | null;
  weightKg: number | null;
  bmi: number | null;
  note: string | null;
  flags: ReadingFlag[];
  consent: boolean;
  savedToRecord: boolean;
  takenByName: string;
  takenAt: string;
};

export type DeskAttendee = {
  id: string;
  name: string;
  phone: string | null;
  age: number | null;
  code: string;
  status: SignupStatus;
  walkIn: boolean;
  hasAccount: boolean;
  checkedInToday: boolean;
  checkedIn: boolean;
  attended: number;
  reading: CampReadingView | null;
};

type SignupRow = {
  id: string;
  userId: string | null;
  familyMemberId: string | null;
  attendeeName: string;
  phone: string | null;
  age: number | null;
  code: string;
  status: string;
  walkIn: boolean;
  checkedInAt: Date | null;
  attendedSessionIds: string[];
  reading: {
    systolic: number | null;
    diastolic: number | null;
    sugar: number | null;
    sugarContext: string | null;
    heightCm: number | null;
    weightKg: number | null;
    bmi: number | null;
    note: string | null;
    flags: unknown;
    consent: boolean;
    vitalIds: string[];
    takenByName: string;
    takenAt: Date;
  } | null;
};

export function readingView(r: SignupRow["reading"]): CampReadingView | null {
  if (!r) return null;
  const ctx = (r.sugarContext as SugarContext | null) ?? null;
  return {
    systolic: r.systolic,
    diastolic: r.diastolic,
    sugar: r.sugar,
    sugarContext: ctx,
    sugarContextLabel: ctx ? (SUGAR_CONTEXT_LABEL[ctx] ?? null) : null,
    heightCm: r.heightCm,
    weightKg: r.weightKg,
    bmi: r.bmi,
    note: r.note,
    flags: Array.isArray(r.flags) ? (r.flags as ReadingFlag[]) : [],
    consent: r.consent,
    savedToRecord: r.vitalIds.length > 0,
    takenByName: r.takenByName,
    takenAt: r.takenAt.toISOString(),
  };
}

function attendeeView(s: SignupRow, today: EventSession | null): DeskAttendee {
  return {
    id: s.id,
    name: s.attendeeName,
    phone: s.phone,
    age: s.age,
    code: s.code,
    status: s.status as SignupStatus,
    walkIn: s.walkIn,
    hasAccount: Boolean(s.userId),
    checkedInToday: today ? s.attendedSessionIds.includes(today.id) : false,
    checkedIn: s.checkedInAt != null,
    attended: s.attendedSessionIds.length,
    reading: readingView(s.reading),
  };
}

const signupSelect = {
  id: true,
  userId: true,
  familyMemberId: true,
  attendeeName: true,
  phone: true,
  age: true,
  code: true,
  status: true,
  walkIn: true,
  checkedInAt: true,
  attendedSessionIds: true,
  reading: {
    select: {
      systolic: true,
      diastolic: true,
      sugar: true,
      sugarContext: true,
      heightCm: true,
      weightKg: true,
      bmi: true,
      note: true,
      flags: true,
      consent: true,
      vitalIds: true,
      takenByName: true,
      takenAt: true,
    },
  },
} as const;

const statusRank: Record<string, number> = { confirmed: 0, waitlist: 1 };

export type CampDeskView = {
  event: {
    id: string;
    title: string;
    kind: EventKind;
    status: string;
    whenLabel: string;
    venue: string;
    publicPath: string;
    sessionCount: number;
  };
  today: { id: string; label: string; index: number } | null;
  /** Readings can be typed from 2 hours before the first session until a day after the last. */
  readingsOpen: boolean;
  canCheckIn: boolean;
  note: string | null;
  attendees: DeskAttendee[];
  stats: {
    booked: number;
    checkedIn: number;
    walkIns: number;
    readings: number;
    followUp: number;
  };
};

function readingsOpen(e: EventRow, now: Date) {
  return (
    e.status === "published" &&
    now.getTime() >= e.startsAt.getTime() - 2 * HOUR &&
    now.getTime() <= e.endsAt.getTime() + 24 * HOUR
  );
}

/** The camp desk for one event: everyone booked, who has come today, and their readings. */
export async function campDesk(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  eventId: string,
  now = new Date(),
): Promise<CampDeskView> {
  const host = await hostOf(db, userId, as);
  const e = await ownEvent(db, host, eventId);
  const sessions = readSessions(e.sessions);
  const today = e.status === "published" ? sessionToday(sessions, now) : null;
  const rows = (await db.healthEventSignup.findMany({
    where: { eventId: e.id, status: { in: ["confirmed", "waitlist"] } },
    select: signupSelect,
    orderBy: { createdAt: "asc" },
  })) as SignupRow[];
  rows.sort(
    (a, b) =>
      Number(a.walkIn) - Number(b.walkIn) ||
      (statusRank[a.status] ?? 2) - (statusRank[b.status] ?? 2),
  );
  const attendees = rows.map((r) => attendeeView(r, today));
  const note =
    e.status === "draft"
      ? "Publish the event first."
      : e.status === "cancelled"
        ? "This event is cancelled."
        : !today
          ? now < e.startsAt
            ? `Check-in opens on the day: ${sessionLabel(sessions[0]!)}.`
            : "No session today. You can still add readings for people who came, for a day after the event."
          : null;
  return {
    event: {
      id: e.id,
      title: e.title,
      kind: e.kind as EventKind,
      status: e.status,
      whenLabel: eventWhenLabel(sessions),
      venue: `${e.venue}, ${e.city}`,
      publicPath: `/events/${e.slug}`,
      sessionCount: sessions.length,
    },
    today: today
      ? {
          id: today.id,
          label: sessionLabel(today),
          index: sessions.findIndex((s) => s.id === today.id) + 1,
        }
      : null,
    readingsOpen: readingsOpen(e, now),
    canCheckIn: Boolean(today),
    note,
    attendees,
    stats: {
      booked: attendees.filter((a) => !a.walkIn && a.status === "confirmed")
        .length,
      checkedIn: attendees.filter((a) =>
        today ? a.checkedInToday : a.checkedIn,
      ).length,
      walkIns: attendees.filter((a) => a.walkIn).length,
      readings: attendees.filter((a) => a.reading).length,
      followUp: attendees.filter((a) => a.reading?.flags.length).length,
    },
  };
}

async function deskEvent(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  eventId: string,
  now: Date,
) {
  const host = await hostOf(db, userId, as);
  const e = await ownEvent(db, host, eventId);
  const today =
    e.status === "published"
      ? sessionToday(readSessions(e.sessions), now)
      : null;
  return { host, e, today };
}

/**
 * Check someone in by booking code (typed or scanned) or by picking them from
 * the list. A person on the waitlist who comes gets the place.
 */
export async function checkInAttendee(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  eventId: string,
  raw: unknown,
  now = new Date(),
): Promise<{ attendee: DeskAttendee; already: boolean }> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const { e, today } = await deskEvent(db, userId, as, eventId, now);
  if (!today)
    fail("DESK_CLOSED", "Check-in opens on the day of a session.", 409);
  const code = typeof r.code === "string" ? normaliseCode(r.code) : "";
  const signupId = typeof r.signupId === "string" ? r.signupId : "";
  if (!code && !signupId)
    fail("CHECKIN_INVALID", "Type or scan a booking code.");
  const s = (await db.healthEventSignup.findFirst({
    where: code ? { code } : { id: signupId, eventId: e.id },
    select: { ...signupSelect, eventId: true },
  })) as (SignupRow & { eventId: string }) | null;
  if (!s) fail("CHECKIN_NOT_FOUND", "No booking has this code.", 404);
  if (s.eventId !== e.id)
    fail("CHECKIN_OTHER_EVENT", "This code is for a different event.", 409);
  if (s.status === "cancelled")
    fail(
      "CHECKIN_CANCELLED",
      `${s.attendeeName}'s booking was cancelled.`,
      409,
    );
  if (s.attendedSessionIds.includes(today.id))
    return { attendee: attendeeView(s, today), already: true };
  const updated = (await db.healthEventSignup.update({
    where: { id: s.id },
    data: {
      status: "confirmed",
      checkedInAt: s.checkedInAt ?? now,
      attendedSessionIds: { push: today.id },
    },
    select: signupSelect,
  })) as SignupRow;
  return { attendee: attendeeView(updated, today), already: false };
}

/** Add someone who came without booking. They are checked in for today's session. */
export async function addWalkIn(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  eventId: string,
  raw: unknown,
  now = new Date(),
): Promise<{ attendee: DeskAttendee }> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const { e, today } = await deskEvent(db, userId, as, eventId, now);
  if (!today)
    fail("DESK_CLOSED", "Walk-ins can be added on the day of a session.", 409);
  const name =
    typeof r.name === "string" ? r.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 80)
    fail("WALKIN_INVALID", "Enter the person's name (2 to 80 letters).");
  const phoneRaw =
    typeof r.phone === "string" ? r.phone.replace(/[\s-]/g, "") : "";
  const phoneDigits = phoneRaw.replace(/^\+?91/, "");
  if (phoneRaw && !/^[6-9]\d{9}$/.test(phoneDigits))
    fail(
      "WALKIN_INVALID",
      "Enter a 10-digit mobile number, or leave it empty.",
    );
  const age = num(r.age, "Age", 0, 120);
  for (let attempt = 0; ; attempt++) {
    try {
      const s = (await db.$transaction(async (tx) => {
        await lockEvent(tx as unknown as PrismaClient, e.id);
        return tx.healthEventSignup.create({
          data: {
            eventId: e.id,
            userId: null,
            who: `walkin:${randomCode(10).toLowerCase()}`,
            attendeeName: name,
            phone: phoneRaw ? `+91${phoneDigits}` : null,
            age,
            status: "confirmed",
            code: randomCode(6),
            walkIn: true,
            checkedInAt: now,
            attendedSessionIds: [today.id],
            createdAt: now,
          },
          select: signupSelect,
        });
      })) as SignupRow;
      return { attendee: attendeeView(s, today) };
    } catch (err) {
      if ((err as { code?: string }).code !== "P2002" || attempt >= 4)
        throw err;
    }
  }
}

function takenBy(host: Host, actorName: string | null) {
  if (host.as === "doctor") return host.name;
  return actorName ? `${actorName}, ${host.name}` : `${host.name} camp desk`;
}

/**
 * Save (or correct) a person's readings. With their agreement, and when they
 * have a Docbook account, the readings also go on their health record, where
 * the doctor and clinic see them too. The patient is told once that the
 * readings are ready.
 */
export async function saveCampReading(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  eventId: string,
  signupId: string,
  raw: unknown,
  now = new Date(),
): Promise<{ attendee: DeskAttendee }> {
  const { host, e, today } = await deskEvent(db, userId, as, eventId, now);
  if (!readingsOpen(e, now))
    fail(
      "DESK_CLOSED",
      "Readings can be added on the day, and up to a day after the event.",
      409,
    );
  const s = (await db.healthEventSignup.findFirst({
    where: { id: signupId, eventId: e.id, status: { not: "cancelled" } },
    select: signupSelect,
  })) as SignupRow | null;
  if (!s) fail("SIGNUP_NOT_FOUND", "Person not found at this event.", 404);
  if (!s.checkedInAt) fail("NOT_CHECKED_IN", "Check them in first.", 409);
  const input = validateCampReading(raw);
  const bmi =
    input.heightCm != null && input.weightKg != null
      ? bmiOf(input.heightCm, input.weightKg)
      : null;
  const flags = readingFlags({ ...input, bmi });
  const actor = await db.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  const takenByName = takenBy(host, actor?.name ?? null);
  const toRecord = input.consent && Boolean(s.userId);
  const takenAt = s.reading?.takenAt ?? now;
  const note = `At ${e.title}`;
  const first = !s.reading;

  await db.$transaction(async (tx) => {
    if (s.reading?.vitalIds.length)
      await tx.vitalReading.deleteMany({
        where: { id: { in: s.reading.vitalIds }, ownerUserId: s.userId ?? "" },
      });
    const vitalIds: string[] = [];
    if (toRecord && s.userId) {
      const base = {
        ownerUserId: s.userId,
        familyMemberId: s.familyMemberId,
        takenAt,
        note,
        recordedByUserId: userId,
        recordedAs: host.as === "doctor" ? "doctor" : "clinic",
        recordedByName: takenByName,
        doctorProfileId: host.as === "doctor" ? host.doctorProfileId : null,
        clinicId: host.as === "clinic" ? host.clinicId : null,
      };
      const rows: Array<{
        type: string;
        value: number;
        value2?: number;
        context?: string;
      }> = [];
      if (input.systolic != null && input.diastolic != null)
        rows.push({
          type: "bp",
          value: input.systolic,
          value2: input.diastolic,
        });
      if (input.sugar != null)
        rows.push({
          type: "sugar",
          value: input.sugar,
          context: input.sugarContext ?? "random",
        });
      if (input.weightKg != null)
        rows.push({ type: "weight", value: input.weightKg });
      for (const row of rows) {
        const v = await tx.vitalReading.create({
          data: { ...base, ...row },
          select: { id: true },
        });
        vitalIds.push(v.id);
      }
    }
    const data = {
      systolic: input.systolic,
      diastolic: input.diastolic,
      sugar: input.sugar,
      sugarContext: input.sugarContext,
      heightCm: input.heightCm,
      weightKg: input.weightKg,
      bmi,
      note: input.note,
      flags,
      consent: input.consent,
      vitalIds,
      takenByUserId: userId,
      takenByName,
    };
    await tx.healthEventReading.upsert({
      where: { signupId: s.id },
      create: { ...data, eventId: e.id, signupId: s.id, takenAt },
      update: data,
    });
  });

  if (first && s.userId) {
    const flagged = flags.length > 0;
    await notifyUser(db, {
      userId: s.userId,
      kind: "reminder",
      title: `${s.attendeeName}'s readings from ${e.title}`,
      body: `${
        flagged
          ? "One or more readings are outside the usual range. This is common and often easy to manage; a check with a doctor soon is a good idea."
          : "All readings are in the usual range. Keep it up."
      }${toRecord ? " They are saved to the health record." : ""}`,
      href: "/patient/events",
    });
  }

  const fresh = (await db.healthEventSignup.findUnique({
    where: { id: s.id },
    select: signupSelect,
  })) as SignupRow;
  return { attendee: attendeeView(fresh, today) };
}
