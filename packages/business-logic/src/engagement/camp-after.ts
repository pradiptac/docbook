import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { readingView, type ReadingFlag } from "./camp-day";
import { BUILTIN_HANDOUTS } from "./handout-library";
import {
  eventWhenLabel,
  hostOf,
  ownEvent,
  readSessions,
  sessionLabel,
  type EventHostAs,
  type EventKind,
  type EventRow,
  type Host,
} from "./health-events";
import { notifyUser } from "./inbox";

/**
 * Plan K3: after a camp, talk or class. The host sends a thank-you note with
 * leaflets to everyone who came, sees how it went (attendance, readings,
 * feedback) and works through a call-back list of people whose readings were
 * outside the usual range. People who came rate the event, read the
 * leaflets, and, for a class series attended well, get a certificate. The
 * doctor's visit brief mentions recent camp readings.
 */

const DAY = 86_400_000;
const IST_MS = 5.5 * 3_600_000;
const FEEDBACK_DAYS = 30;
const MAX_LEAFLETS = 5;

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

const pad = (n: number) => String(n).padStart(2, "0");
/** dd/mm/yyyy in India time. */
export function istDateLabel(d: Date): string {
  const x = new Date(d.getTime() + IST_MS);
  return `${pad(x.getUTCDate())}/${pad(x.getUTCMonth() + 1)}/${x.getUTCFullYear()}`;
}

// ---------------------------------------------------------------------------
// Pure helpers

export const CALL_STATUSES = [
  "to_call",
  "called",
  "no_answer",
  "booked",
  "not_needed",
] as const;
export type CallStatus = (typeof CALL_STATUSES)[number];
export const CALL_STATUS_LABEL: Record<CallStatus, string> = {
  to_call: "To call",
  called: "Called",
  no_answer: "No answer",
  booked: "Booked a visit",
  not_needed: "Not needed",
};

/** Pure: a class series earns a certificate at three quarters of the sessions, once it is over. */
export function certificateEligible(
  kind: string,
  sessionCount: number,
  attended: number,
  ended: boolean,
): boolean {
  return (
    kind === "class" &&
    ended &&
    sessionCount > 0 &&
    attended >= Math.ceil(sessionCount * 0.75)
  );
}

export type FeedbackSummary = {
  count: number;
  average: number | null;
  /** Count of 1, 2, 3, 4 and 5 star ratings. */
  stars: [number, number, number, number, number];
  recommendPct: number | null;
};

/** Pure: average rating, star counts and the share who would recommend it. */
export function feedbackSummary(
  rows: Array<{ rating: number; recommend: boolean | null }>,
): FeedbackSummary {
  const stars: FeedbackSummary["stars"] = [0, 0, 0, 0, 0];
  for (const r of rows)
    if (r.rating >= 1 && r.rating <= 5)
      stars[r.rating - 1] = (stars[r.rating - 1] ?? 0) + 1;
  const answered = rows.filter((r) => r.recommend != null);
  return {
    count: rows.length,
    average: rows.length
      ? Math.round(
          (rows.reduce((a, r) => a + r.rating, 0) / rows.length) * 10,
        ) / 10
      : null,
    stars,
    recommendPct: answered.length
      ? Math.round(
          (answered.filter((r) => r.recommend).length / answered.length) * 100,
        )
      : null,
  };
}

/** Pure: "BP 150/95, sugar 210 (any time), BMI 27.7". */
export function readingText(r: {
  systolic: number | null;
  diastolic: number | null;
  sugar: number | null;
  sugarContextLabel?: string | null;
  bmi: number | null;
  weightKg: number | null;
}): string {
  const parts: string[] = [];
  if (r.systolic != null) parts.push(`BP ${r.systolic}/${r.diastolic}`);
  if (r.sugar != null)
    parts.push(
      `sugar ${r.sugar}${r.sugarContextLabel ? ` (${r.sugarContextLabel.toLowerCase()})` : ""}`,
    );
  if (r.bmi != null) parts.push(`BMI ${r.bmi}`);
  else if (r.weightKg != null) parts.push(`weight ${r.weightKg} kg`);
  return parts.join(", ");
}

// ---------------------------------------------------------------------------
// Leaflets

export type EventLeaflet = {
  key: string;
  title: string;
  titleHi: string | null;
  bodyEn: string;
  bodyHi: string | null;
};

async function leafletChoices(db: PrismaClient, host: Host) {
  const custom =
    host.as === "doctor"
      ? await db.handout.findMany({
          where: { doctorProfileId: host.doctorProfileId },
          orderBy: { title: "asc" },
          select: { id: true, title: true },
        })
      : [];
  return [
    ...custom.map((h) => ({
      key: `custom:${h.id}`,
      title: h.title,
      mine: true,
    })),
    ...BUILTIN_HANDOUTS.map((h) => ({
      key: `builtin:${h.key}`,
      title: h.title,
      mine: false,
    })),
  ];
}

async function leafletCopies(
  db: PrismaClient,
  host: Host,
  keys: string[],
): Promise<EventLeaflet[]> {
  const out: EventLeaflet[] = [];
  for (const k of keys) {
    if (k.startsWith("builtin:")) {
      const b = BUILTIN_HANDOUTS.find((h) => `builtin:${h.key}` === k);
      if (!b) fail("LEAFLET_NOT_FOUND", "Leaflet not found.", 404);
      out.push({
        key: k,
        title: b.title,
        titleHi: b.titleHi,
        bodyEn: b.bodyEn,
        bodyHi: b.bodyHi,
      });
    } else if (k.startsWith("custom:") && host.as === "doctor") {
      const h = await db.handout.findFirst({
        where: { id: k.slice(7), doctorProfileId: host.doctorProfileId },
      });
      if (!h) fail("LEAFLET_NOT_FOUND", "Leaflet not found.", 404);
      out.push({
        key: k,
        title: h.title,
        titleHi: h.titleHi,
        bodyEn: h.bodyEn,
        bodyHi: h.bodyHi,
      });
      await db.handout.update({
        where: { id: h.id },
        data: { uses: { increment: 1 } },
      });
    } else {
      fail("LEAFLET_NOT_FOUND", "Leaflet not found.", 404);
    }
  }
  return out;
}

const readLeaflets = (raw: unknown): EventLeaflet[] =>
  Array.isArray(raw) ? (raw as EventLeaflet[]) : [];

type AfterRow = EventRow & {
  thankYouNote: string | null;
  thankYouSentAt: Date | null;
  leaflets: unknown;
};

// ---------------------------------------------------------------------------
// Host: results, call-back list, thank-you

export type CallBackRow = {
  signupId: string;
  name: string;
  phone: string | null;
  age: number | null;
  walkIn: boolean;
  flags: ReadingFlag[];
  reading: string;
  savedToRecord: boolean;
  callStatus: CallStatus;
  callStatusLabel: string;
  callNote: string | null;
  callUpdated: string | null;
};

export type EventResults = {
  event: {
    id: string;
    title: string;
    kind: EventKind;
    status: string;
    whenLabel: string;
    venue: string;
    publicPath: string;
    sessionCount: number;
    started: boolean;
    ended: boolean;
  };
  totals: {
    booked: number;
    came: number;
    noShows: number;
    walkIns: number;
    readings: number;
    savedToRecord: number;
    followUp: number;
  };
  flags: { bp: number; sugar: number; bmi: number };
  sessions: Array<{ label: string; came: number }>;
  feedback: FeedbackSummary & {
    comments: Array<{
      rating: number;
      recommend: boolean | null;
      comment: string;
      date: string;
    }>;
  };
  callBack: CallBackRow[];
  thankYou: {
    sent: boolean;
    sentOn: string | null;
    note: string | null;
    leaflets: Array<{ key: string; title: string }>;
    recipients: number;
  };
  canThank: boolean;
  leafletChoices: Array<{ key: string; title: string; mine: boolean }>;
  callStatuses: Array<{ key: CallStatus; label: string }>;
};

async function cameAccounts(
  db: PrismaClient,
  eventId: string,
): Promise<string[]> {
  const rows = await db.healthEventSignup.findMany({
    where: { eventId, checkedInAt: { not: null }, userId: { not: null } },
    select: { userId: true },
  });
  return [...new Set(rows.flatMap((r) => (r.userId ? [r.userId] : [])))];
}

/** How the event went: attendance, readings, feedback, the call-back list and the thank-you. */
export async function eventResults(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  eventId: string,
  now = new Date(),
): Promise<EventResults> {
  const host = await hostOf(db, userId, as);
  const e = (await ownEvent(db, host, eventId)) as AfterRow;
  const sessions = readSessions(e.sessions);
  const [signups, feedback, recipients, choices] = await Promise.all([
    db.healthEventSignup.findMany({
      where: { eventId: e.id, status: { in: ["confirmed", "waitlist"] } },
      orderBy: { createdAt: "asc" },
      include: { reading: true },
    }),
    db.healthEventFeedback.findMany({
      where: { eventId: e.id },
      orderBy: { createdAt: "desc" },
      select: { rating: true, recommend: true, comment: true, createdAt: true },
    }),
    cameAccounts(db, e.id),
    leafletChoices(db, host),
  ]);
  const came = signups.filter((s) => s.checkedInAt);
  const withReading = signups.filter((s) => s.reading);
  const flagCount = { bp: 0, sugar: 0, bmi: 0 };
  const callBack: CallBackRow[] = [];
  for (const s of withReading) {
    const v = readingView(s.reading)!;
    for (const f of v.flags) flagCount[f.kind]++;
    if (!v.flags.length) continue;
    const status = (CALL_STATUSES as readonly string[]).includes(
      s.reading!.callStatus ?? "",
    )
      ? (s.reading!.callStatus as CallStatus)
      : "to_call";
    callBack.push({
      signupId: s.id,
      name: s.attendeeName,
      phone: s.phone,
      age: s.age,
      walkIn: s.walkIn,
      flags: v.flags,
      reading: readingText(v),
      savedToRecord: v.savedToRecord,
      callStatus: status,
      callStatusLabel: CALL_STATUS_LABEL[status],
      callNote: s.reading!.callNote,
      callUpdated: s.reading!.callUpdatedAt
        ? istDateLabel(s.reading!.callUpdatedAt)
        : null,
    });
  }
  // Most worrying first, then those still to call.
  const toneOf = (r: CallBackRow) => Math.max(...r.flags.map((f) => f.tone));
  callBack.sort(
    (a, b) =>
      Number(a.callStatus !== "to_call") - Number(b.callStatus !== "to_call") ||
      toneOf(b) - toneOf(a),
  );
  const leaflets = readLeaflets(e.leaflets);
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
      started: e.startsAt <= now,
      ended: e.endsAt <= now,
    },
    totals: {
      booked: signups.filter((s) => !s.walkIn && s.status === "confirmed")
        .length,
      came: came.length,
      noShows: signups.filter(
        (s) => !s.walkIn && s.status === "confirmed" && !s.checkedInAt,
      ).length,
      walkIns: signups.filter((s) => s.walkIn).length,
      readings: withReading.length,
      savedToRecord: withReading.filter((s) => s.reading!.vitalIds.length)
        .length,
      followUp: callBack.length,
    },
    flags: flagCount,
    sessions: sessions.map((s) => ({
      label: sessionLabel(s),
      came: signups.filter((x) => x.attendedSessionIds.includes(s.id)).length,
    })),
    feedback: {
      ...feedbackSummary(feedback),
      comments: feedback
        .filter((f) => f.comment)
        .slice(0, 500)
        .map((f) => ({
          rating: f.rating,
          recommend: f.recommend,
          comment: f.comment!,
          date: istDateLabel(f.createdAt),
        })),
    },
    callBack,
    thankYou: {
      sent: Boolean(e.thankYouSentAt),
      sentOn: e.thankYouSentAt ? istDateLabel(e.thankYouSentAt) : null,
      note: e.thankYouNote,
      leaflets: leaflets.map((l) => ({ key: l.key, title: l.title })),
      recipients: recipients.length,
    },
    canThank:
      e.status === "published" && e.startsAt <= now && !e.thankYouSentAt,
    leafletChoices: choices,
    callStatuses: CALL_STATUSES.map((k) => ({
      key: k,
      label: CALL_STATUS_LABEL[k],
    })),
  };
}

/** Send a thank-you note, with up to five leaflets, to every account that came. Once per event. */
export async function sendEventThankYou(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  eventId: string,
  raw: unknown,
  now = new Date(),
): Promise<EventResults> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const host = await hostOf(db, userId, as);
  const e = (await ownEvent(db, host, eventId)) as AfterRow;
  if (e.status !== "published")
    fail("EVENT_STATE", "Only a published event can send a thank-you.", 409);
  if (e.startsAt > now)
    fail("EVENT_STATE", "Send the thank-you once the event has started.", 409);
  if (e.thankYouSentAt)
    fail("THANKS_SENT", "The thank-you has already been sent.", 409);
  const note = typeof r.note === "string" ? r.note.trim() : "";
  if (note.length < 10 || note.length > 1000)
    fail("THANKS_INVALID", "Write a short note (10 to 1000 letters).");
  const keys = Array.isArray(r.leaflets)
    ? [...new Set(r.leaflets.filter((k): k is string => typeof k === "string"))]
    : [];
  if (keys.length > MAX_LEAFLETS)
    fail("THANKS_INVALID", `Choose up to ${MAX_LEAFLETS} leaflets.`);
  const leaflets = await leafletCopies(db, host, keys);
  const claimed = await db.healthEvent.updateMany({
    where: { id: e.id, thankYouSentAt: null },
    data: { thankYouNote: note, thankYouSentAt: now, leaflets },
  });
  if (!claimed.count)
    fail("THANKS_SENT", "The thank-you has already been sent.", 409);
  const extra = [
    leaflets.length
      ? `${leaflets.length} leaflet${leaflets.length === 1 ? "" : "s"}`
      : null,
    "a short feedback form",
  ]
    .filter(Boolean)
    .join(" and ");
  for (const uid of await cameAccounts(db, e.id)) {
    await notifyUser(db, {
      userId: uid,
      kind: "reminder",
      title: `Thank you for coming to ${e.title}`,
      body: `${note.length > 140 ? `${note.slice(0, 137)}…` : note} ${host.name} also shared ${extra}.`,
      href: "/patient/events",
    });
  }
  return eventResults(db, userId, as, eventId, now);
}

/** Mark how a call-back went: `{ status, note? }`. */
export async function setCallBack(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  eventId: string,
  signupId: string,
  raw: unknown,
  now = new Date(),
): Promise<{ row: CallBackRow }> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const host = await hostOf(db, userId, as);
  const e = await ownEvent(db, host, eventId);
  const status = typeof r.status === "string" ? r.status : "";
  if (!(CALL_STATUSES as readonly string[]).includes(status))
    fail("CALL_INVALID", "Choose how the call went.");
  const note =
    typeof r.note === "string" && r.note.trim()
      ? r.note.trim().slice(0, 300)
      : null;
  const reading = await db.healthEventReading.findFirst({
    where: { signupId, eventId: e.id },
    select: { id: true },
  });
  if (!reading) fail("SIGNUP_NOT_FOUND", "No readings for this person.", 404);
  await db.healthEventReading.update({
    where: { id: reading.id },
    data: { callStatus: status, callNote: note, callUpdatedAt: now },
  });
  const res = await eventResults(db, userId, as, eventId, now);
  const row = res.callBack.find((c) => c.signupId === signupId);
  if (!row)
    fail("SIGNUP_NOT_FOUND", "This person is not on the call-back list.", 404);
  return { row };
}

const csvCell = (v: string | number | null | undefined) => {
  const s = v == null ? "" : String(v);
  // Keep spreadsheet formulas from running when the file is opened.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** The call-back list as a CSV file. */
export async function callBackCsv(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  eventId: string,
): Promise<{ filename: string; csv: string }> {
  const res = await eventResults(db, userId, as, eventId);
  const lines = [
    [
      "Name",
      "Mobile",
      "Age",
      "Walk-in",
      "Readings",
      "Outside the usual range",
      "Call",
      "Note",
      "Updated",
    ],
    ...res.callBack.map((c) => [
      c.name,
      c.phone,
      c.age,
      c.walkIn ? "Yes" : "No",
      c.reading,
      c.flags.map((f) => f.label).join("; "),
      c.callStatusLabel,
      c.callNote,
      c.callUpdated,
    ]),
  ];
  const slug =
    res.event.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "event";
  return {
    filename: `call-back-${slug}.csv`,
    csv: lines.map((l) => l.map(csvCell).join(",")).join("\r\n") + "\r\n",
  };
}

// ---------------------------------------------------------------------------
// Patient: after the event

export type EventAfterView = {
  thankYouNote: string | null;
  thankYouOn: string | null;
  leaflets: EventLeaflet[];
  /** People who came can rate the event for 30 days after it ends. */
  feedbackOpen: boolean;
  myFeedback: {
    rating: number;
    recommend: boolean | null;
    comment: string | null;
  } | null;
};

/** For My events: the thank-you, leaflets and feedback of each event an account came to. */
export async function afterViews(
  db: PrismaClient,
  userId: string,
  events: Array<
    { id: string; startsAt: Date; endsAt: Date; status: string } & Record<
      string,
      unknown
    >
  >,
  cameEventIds: Set<string>,
  now = new Date(),
): Promise<Map<string, EventAfterView>> {
  const ids = events.filter((e) => cameEventIds.has(e.id)).map((e) => e.id);
  const out = new Map<string, EventAfterView>();
  if (!ids.length) return out;
  const mine = await db.healthEventFeedback.findMany({
    where: { userId, eventId: { in: ids } },
    select: { eventId: true, rating: true, recommend: true, comment: true },
  });
  const fb = new Map(mine.map((f) => [f.eventId, f]));
  for (const e of events) {
    if (!cameEventIds.has(e.id)) continue;
    const row = e as unknown as AfterRow;
    out.set(e.id, {
      thankYouNote: row.thankYouNote ?? null,
      thankYouOn: row.thankYouSentAt ? istDateLabel(row.thankYouSentAt) : null,
      leaflets: readLeaflets(row.leaflets),
      feedbackOpen:
        e.status === "published" &&
        e.startsAt <= now &&
        now.getTime() <= e.endsAt.getTime() + FEEDBACK_DAYS * DAY,
      myFeedback: fb.has(e.id)
        ? {
            rating: fb.get(e.id)!.rating,
            recommend: fb.get(e.id)!.recommend,
            comment: fb.get(e.id)!.comment,
          }
        : null,
    });
  }
  return out;
}

/** Rate an event you came to `{ rating: 1-5, recommend?, comment? }`; send again to change it. */
export async function submitEventFeedback(
  db: PrismaClient,
  userId: string,
  slug: string,
  raw: unknown,
  now = new Date(),
) {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const e = await db.healthEvent.findUnique({
    where: { slug },
    select: { id: true, status: true, startsAt: true, endsAt: true },
  });
  if (!e) fail("EVENT_NOT_FOUND", "Event not found.", 404);
  const came = await db.healthEventSignup.count({
    where: { eventId: e.id, userId, checkedInAt: { not: null } },
  });
  if (!came)
    fail(
      "FEEDBACK_NOT_ALLOWED",
      "Only people who came can share feedback.",
      403,
    );
  if (
    e.status !== "published" ||
    e.startsAt > now ||
    now.getTime() > e.endsAt.getTime() + FEEDBACK_DAYS * DAY
  )
    fail("FEEDBACK_CLOSED", "Feedback is closed for this event.", 409);
  const rating = typeof r.rating === "number" ? r.rating : Number(r.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    fail("FEEDBACK_INVALID", "Choose 1 to 5 stars.");
  const recommend = typeof r.recommend === "boolean" ? r.recommend : null;
  const comment =
    typeof r.comment === "string" && r.comment.trim()
      ? r.comment.trim().slice(0, 600)
      : null;
  const f = await db.healthEventFeedback.upsert({
    where: { eventId_userId: { eventId: e.id, userId } },
    create: { eventId: e.id, userId, rating, recommend, comment },
    update: { rating, recommend, comment },
    select: { rating: true, recommend: true, comment: true },
  });
  return { feedback: f };
}

export type EventCertificate = {
  name: string;
  title: string;
  hostName: string;
  venue: string;
  firstDay: string;
  lastDay: string;
  attended: number;
  sessionCount: number;
  code: string;
};

/** The certificate for a class series attended well: your own booking, or a family member's. */
export async function eventCertificate(
  db: PrismaClient,
  userId: string,
  signupId: string,
  now = new Date(),
): Promise<EventCertificate> {
  const s = await db.healthEventSignup.findFirst({
    where: { id: signupId, userId, status: "confirmed" },
    include: { event: true },
  });
  if (!s) fail("CERTIFICATE_NOT_FOUND", "Certificate not found.", 404);
  const e = s.event as AfterRow;
  const sessions = readSessions(e.sessions);
  if (
    !certificateEligible(
      e.kind,
      sessions.length,
      s.attendedSessionIds.length,
      e.endsAt <= now,
    )
  )
    fail(
      "CERTIFICATE_NOT_READY",
      "The certificate is for a class series, after it ends, when three quarters of the sessions were attended.",
      409,
    );
  const host =
    e.doctorProfileId != null
      ? await db.doctorProfile.findUnique({
          where: { id: e.doctorProfileId },
          select: { displayName: true, user: { select: { name: true } } },
        })
      : null;
  const clinic = e.clinicId
    ? await db.clinic.findUnique({
        where: { id: e.clinicId },
        select: { name: true },
      })
    : null;
  return {
    name: s.attendeeName,
    title: e.title,
    hostName: host
      ? host.displayName || host.user.name || "Doctor"
      : (clinic?.name ?? "DoctorX"),
    venue: `${e.venue}, ${e.city}`,
    firstDay: istDateLabel(e.startsAt),
    lastDay: istDateLabel(e.endsAt),
    attended: s.attendedSessionIds.length,
    sessionCount: sessions.length,
    code: s.code,
  };
}

// ---------------------------------------------------------------------------
// Doctor's visit brief

/**
 * Recent camp readings for a patient, for the visit brief: readings saved to
 * the health record (with the patient's agreement), or taken at this doctor's
 * own camp. The last 6 months, newest first.
 */
export async function campReadingsForVisit(
  db: PrismaClient,
  v: {
    doctorProfileId: string;
    patientUserId: string;
    familyMemberId: string | null;
    startsAt: Date;
  },
): Promise<Array<{ tone: "info" | "warn"; text: string; href?: string }>> {
  const rows = await db.healthEventReading.findMany({
    where: {
      takenAt: {
        gte: new Date(v.startsAt.getTime() - 183 * DAY),
        lte: v.startsAt,
      },
      signup: { userId: v.patientUserId, familyMemberId: v.familyMemberId },
    },
    orderBy: { takenAt: "desc" },
    take: 5,
    include: {
      signup: {
        select: { event: { select: { title: true, doctorProfileId: true } } },
      },
    },
  });
  const seen = rows.filter(
    (r) =>
      r.vitalIds.length > 0 ||
      r.signup.event.doctorProfileId === v.doctorProfileId,
  );
  return seen.slice(0, 2).map((r) => {
    const view = readingView(r)!;
    const flags = view.flags.map((f) => f.label.toLowerCase());
    return {
      tone: view.flags.some((f) => f.tone === 2) ? "warn" : "info",
      text: `At ${r.signup.event.title} on ${istDateLabel(r.takenAt)}: ${readingText(view)}${flags.length ? ` (${flags.join(", ")})` : ""}`,
    };
  });
}
