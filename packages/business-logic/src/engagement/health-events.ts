import { randomInt } from "node:crypto";
import {
  afterViews,
  certificateEligible,
  type EventAfterView,
} from "./camp-after";
import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { utcToIstParts } from "../appointments/time";
import { slugifyPlace } from "../discovery/directory";
import { icsEscape, icsFold, icsStamp } from "./calendar";
import { notifyUser } from "./inbox";
import { eveReminderTime } from "./procedures";
import { appLink } from "./whatsapp";
import { readingView, type CampReadingView } from "./camp-day";

/**
 * Plan K1: health camps, talks and class series run by doctors and clinics.
 * Hosts create and publish events; patients book a place for themselves or a
 * family member. When an event is full, people join a waitlist and move up in
 * order when a place opens. Reminders go the evening before and two hours
 * before each session.
 */

export const EVENT_KINDS = ["camp", "talk", "class"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export const EVENT_KIND_LABEL: Record<EventKind, string> = {
  camp: "Health camp",
  talk: "Health talk",
  class: "Class series",
};

export const EVENT_TOPICS = [
  "general",
  "diabetes",
  "heart",
  "pregnancy",
  "child",
  "eyes",
  "dental",
  "bones",
  "women",
  "mind",
  "skin",
  "tobacco",
  "breathing",
  "other",
] as const;
export type EventTopic = (typeof EVENT_TOPICS)[number];
export const EVENT_TOPIC_LABEL: Record<EventTopic, string> = {
  general: "General health",
  diabetes: "Diabetes",
  heart: "Heart and BP",
  pregnancy: "Pregnancy and baby",
  child: "Child health",
  eyes: "Eyes",
  dental: "Teeth",
  bones: "Bones and joints",
  women: "Women's health",
  mind: "Mind and sleep",
  skin: "Skin",
  tobacco: "Quit tobacco",
  breathing: "Breathing and lungs",
  other: "Other",
};

export type EventHostAs = "doctor" | "clinic";
export type EventStatus = "draft" | "published" | "cancelled";
export type SignupStatus = "confirmed" | "waitlist" | "cancelled";

const HOUR = 3_600_000;
const MAX_SESSIONS = 12;
const MAX_SESSION_HOURS = 12;
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

const pad = (n: number) => String(n).padStart(2, "0");
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "9:30 am" in India time. */
export function eventTimeLabel(d: Date): string {
  const p = utcToIstParts(d);
  return `${p.hour % 12 || 12}:${pad(p.minute)} ${p.hour < 12 ? "am" : "pm"}`;
}

/** "Sat, 09/01/2027" in India time. */
export function eventDayLabel(d: Date): string {
  const p = utcToIstParts(d);
  return `${WEEKDAY[p.dayOfWeek]}, ${pad(p.day)}/${pad(p.month)}/${p.year}`;
}

export type EventSession = {
  id: string;
  startsAt: string;
  endsAt: string;
  topic?: string | null;
};

export type EventSessionView = EventSession & { label: string };

/** "Sat, 09/01/2027 · 9:00 am – 1:00 pm". */
export function sessionLabel(s: { startsAt: string; endsAt: string }): string {
  const a = new Date(s.startsAt);
  const b = new Date(s.endsAt);
  return `${eventDayLabel(a)} · ${eventTimeLabel(a)} – ${eventTimeLabel(b)}`;
}

/** One line for when an event happens: the session for a single one, or how many sessions from when. */
export function eventWhenLabel(sessions: EventSession[]): string {
  if (!sessions.length) return "";
  if (sessions.length === 1) return sessionLabel(sessions[0]!);
  const a = new Date(sessions[0]!.startsAt);
  return `${sessions.length} sessions from ${eventDayLabel(a)} · ${eventTimeLabel(a)}`;
}

export function readSessions(raw: unknown): EventSession[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (s): s is EventSession =>
        !!s &&
        typeof s === "object" &&
        typeof (s as EventSession).id === "string" &&
        typeof (s as EventSession).startsAt === "string" &&
        typeof (s as EventSession).endsAt === "string",
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

const withLabels = (sessions: EventSession[]): EventSessionView[] =>
  sessions.map((s) => ({ ...s, label: sessionLabel(s) }));

export type EventInput = {
  kind: EventKind;
  topic: EventTopic;
  title: string;
  summary: string;
  details: string;
  audience: string | null;
  language: string | null;
  venue: string;
  city: string;
  mapUrl: string | null;
  clinicBranchId: string | null;
  sessions: EventSession[];
  seats: number;
  feeInr: number;
};

function text(v: unknown, label: string, min: number, max: number): string {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  if (s.length < min)
    fail("EVENT_INVALID", `${label} needs at least ${min} characters.`);
  if (s.length > max)
    fail("EVENT_INVALID", `${label} can be at most ${max} characters.`);
  return s;
}

function optText(v: unknown, label: string, max: number): string | null {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  if (!s) return null;
  if (s.length > max)
    fail("EVENT_INVALID", `${label} can be at most ${max} characters.`);
  return s;
}

function int(v: unknown, label: string, min: number, max: number): number {
  const n =
    typeof v === "number"
      ? v
      : typeof v === "string" && v.trim()
        ? Number(v)
        : NaN;
  if (!Number.isInteger(n) || n < min || n > max)
    fail(
      "EVENT_INVALID",
      `${label} must be a whole number from ${min} to ${max}.`,
    );
  return n;
}

/**
 * Pure: check and tidy what a host typed. Times must carry an offset (the
 * forms send India time, "+05:30"). Sessions come back sorted, with ids kept
 * when given so reminders are not sent twice for an unchanged session.
 */
export function validateEventInput(raw: unknown, now = new Date()): EventInput {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const kind = r.kind as EventKind;
  if (!EVENT_KINDS.includes(kind))
    fail("EVENT_INVALID", "Choose what kind of event this is.");
  const topic = (
    EVENT_TOPICS.includes(r.topic as EventTopic) ? r.topic : "general"
  ) as EventTopic;
  const mapUrl = optText(r.mapUrl, "Map link", 500);
  if (mapUrl && !/^https:\/\/\S+$/.test(mapUrl))
    fail("EVENT_INVALID", "The map link must start with https://.");
  const rawSessions = Array.isArray(r.sessions) ? r.sessions : [];
  if (!rawSessions.length) fail("EVENT_INVALID", "Add the date and time.");
  if (rawSessions.length > MAX_SESSIONS)
    fail(
      "EVENT_INVALID",
      `A class series can have at most ${MAX_SESSIONS} sessions.`,
    );
  if (kind !== "class" && rawSessions.length > 1)
    fail(
      "EVENT_INVALID",
      "A camp or talk has one session. Choose a class series for several.",
    );
  const used = new Set<string>();
  const sessions = rawSessions.map((x, i) => {
    const s = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const start = new Date(String(s.startsAt ?? ""));
    const end = new Date(String(s.endsAt ?? ""));
    const n = rawSessions.length > 1 ? ` for session ${i + 1}` : "";
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
      fail("EVENT_INVALID", `Add a start and end time${n}.`);
    if (end <= start)
      fail("EVENT_INVALID", `The end time must be after the start${n}.`);
    if (end.getTime() - start.getTime() > MAX_SESSION_HOURS * HOUR)
      fail(
        "EVENT_INVALID",
        `A session can be at most ${MAX_SESSION_HOURS} hours${n}.`,
      );
    let id =
      typeof s.id === "string" && /^[a-z0-9]{4,16}$/.test(s.id) ? s.id : "";
    if (!id || used.has(id)) id = `s${start.getTime().toString(36)}${i}`;
    used.add(id);
    return {
      id,
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      topic: optText(s.topic, `Topic${n}`, 120),
    };
  });
  sessions.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  for (let i = 1; i < sessions.length; i++) {
    if (sessions[i]!.startsAt < sessions[i - 1]!.endsAt)
      fail("EVENT_INVALID", "Two sessions overlap. Check the times.");
  }
  if (new Date(sessions[sessions.length - 1]!.endsAt) <= now)
    fail("EVENT_INVALID", "The event has to end in the future.");
  return {
    kind,
    topic,
    title: text(r.title, "The title", 4, 100),
    summary: text(r.summary, "The short line", 10, 160),
    details:
      typeof r.details === "string" && r.details.trim().length >= 20
        ? r.details.trim().slice(0, 3000)
        : fail(
            "EVENT_INVALID",
            "Tell people what happens at the event (at least 20 characters).",
          ),
    audience: optText(r.audience, "Who it is for", 120),
    language: optText(r.language, "Language", 60),
    venue: text(r.venue, "The place", 3, 200),
    city: text(r.city, "The city", 2, 60),
    mapUrl,
    clinicBranchId:
      typeof r.clinicBranchId === "string" && r.clinicBranchId
        ? r.clinicBranchId
        : null,
    sessions,
    seats: int(r.seats, "Seats", 1, 2000),
    feeInr: int(r.feeInr ?? 0, "The fee", 0, 100000),
  };
}

/** Pure: a readable, unique-enough address, e.g. "free-diabetes-camp-pune-k7p2". */
export function eventSlug(title: string, city: string, suffix: string): string {
  const base = slugifyPlace(title)
    .split("-")
    .filter(Boolean)
    .slice(0, 8)
    .join("-");
  return [base || "event", slugifyPlace(city), suffix]
    .filter(Boolean)
    .join("-")
    .slice(0, 120);
}

/** @internal shared with camp-day.ts */
export function randomCode(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++)
    s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s;
}

/** Pure: free places left. */
export function seatsLeft(seats: number, confirmed: number): number {
  return Math.max(0, seats - confirmed);
}

/** Pure: when the two reminders for a session go out. */
export function sessionReminderTimes(startsAt: Date): {
  eve: Date;
  soon: Date;
} {
  return {
    eve: eveReminderTime(startsAt),
    soon: new Date(startsAt.getTime() - 2 * HOUR),
  };
}

// ---------------------------------------------------------------------------
// Hosts

/** @internal shared with camp-day.ts */
export type Host =
  | {
      as: "doctor";
      doctorProfileId: string;
      name: string;
      path: string;
      approved: boolean;
    }
  | {
      as: "clinic";
      clinicId: string;
      name: string;
      path: string;
      approved: boolean;
      branches: Array<{
        id: string;
        name: string;
        city: string;
        address: string;
        mapUrl: string | null;
      }>;
    };

/** @internal shared with camp-day.ts */
export async function hostOf(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
): Promise<Host> {
  if (as === "doctor") {
    const d = await db.doctorProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        slug: true,
        displayName: true,
        verificationStatus: true,
        user: { select: { name: true } },
      },
    });
    if (!d) fail("DOCTOR_NOT_FOUND", "Only a doctor can do this.", 403);
    return {
      as,
      doctorProfileId: d.id,
      name: d.displayName || d.user.name || "Doctor",
      path: `/doctor/${d.slug}`,
      approved: d.verificationStatus === "APPROVED",
    };
  }
  const m = await db.clinicMembership.findFirst({
    where: { userId, role: "OWNER" },
    orderBy: { createdAt: "asc" },
    select: {
      clinic: {
        select: {
          id: true,
          name: true,
          slug: true,
          isSandbox: true,
          verificationStatus: true,
          branches: {
            where: { isActive: true },
            orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
            select: {
              id: true,
              name: true,
              city: true,
              addressLine1: true,
              addressLine2: true,
              googleMapsUrl: true,
            },
          },
        },
      },
    },
  });
  if (!m) fail("CLINIC_NOT_FOUND", "Only a clinic owner can do this.", 403);
  const c = m.clinic;
  return {
    as,
    clinicId: c.id,
    name: c.name,
    path: `/clinic/${c.slug}`,
    approved: !c.isSandbox && c.verificationStatus === "APPROVED",
    branches: c.branches.map((b) => ({
      id: b.id,
      name: b.name,
      city: b.city,
      address: [b.addressLine1, b.addressLine2].filter(Boolean).join(", "),
      mapUrl: b.googleMapsUrl,
    })),
  };
}

const hostWhere = (h: Host) =>
  h.as === "doctor"
    ? { doctorProfileId: h.doctorProfileId }
    : { clinicId: h.clinicId };

/** @internal shared with camp-day.ts */
export type EventRow = {
  id: string;
  slug: string;
  hostKind: string;
  doctorProfileId: string | null;
  clinicId: string | null;
  clinicBranchId: string | null;
  kind: string;
  topic: string;
  title: string;
  summary: string;
  details: string;
  audience: string | null;
  language: string | null;
  venue: string;
  city: string;
  citySlug: string;
  mapUrl: string | null;
  sessions: unknown;
  startsAt: Date;
  endsAt: Date;
  seats: number;
  feeInr: number;
  status: string;
  publishedAt: Date | null;
  cancelledAt: Date | null;
  cancelNote: string | null;
};

async function counts(db: PrismaClient, eventIds: string[]) {
  const rows = eventIds.length
    ? await db.healthEventSignup.groupBy({
        by: ["eventId", "status"],
        where: {
          eventId: { in: eventIds },
          status: { in: ["confirmed", "waitlist"] },
        },
        _count: { _all: true },
      })
    : [];
  const map = new Map<string, { confirmed: number; waitlist: number }>();
  for (const r of rows) {
    const c = map.get(r.eventId) ?? { confirmed: 0, waitlist: 0 };
    if (r.status === "confirmed") c.confirmed = r._count._all;
    else c.waitlist = r._count._all;
    map.set(r.eventId, c);
  }
  return (id: string) => map.get(id) ?? { confirmed: 0, waitlist: 0 };
}

export type HostEventView = {
  id: string;
  slug: string;
  publicPath: string;
  kind: EventKind;
  kindLabel: string;
  topic: EventTopic;
  topicLabel: string;
  title: string;
  summary: string;
  details: string;
  audience: string | null;
  language: string | null;
  venue: string;
  city: string;
  mapUrl: string | null;
  clinicBranchId: string | null;
  sessions: EventSessionView[];
  startsAt: string;
  endsAt: string;
  whenLabel: string;
  seats: number;
  feeInr: number;
  status: EventStatus;
  publishedAt: string | null;
  cancelledAt: string | null;
  cancelNote: string | null;
  confirmed: number;
  waitlist: number;
  seatsLeft: number;
  started: boolean;
  ended: boolean;
};

function hostView(
  e: EventRow,
  c: { confirmed: number; waitlist: number },
  now: Date,
): HostEventView {
  const sessions = readSessions(e.sessions);
  return {
    id: e.id,
    slug: e.slug,
    publicPath: `/events/${e.slug}`,
    kind: e.kind as EventKind,
    kindLabel: EVENT_KIND_LABEL[e.kind as EventKind] ?? e.kind,
    topic: e.topic as EventTopic,
    topicLabel: EVENT_TOPIC_LABEL[e.topic as EventTopic] ?? e.topic,
    title: e.title,
    summary: e.summary,
    details: e.details,
    audience: e.audience,
    language: e.language,
    venue: e.venue,
    city: e.city,
    mapUrl: e.mapUrl,
    clinicBranchId: e.clinicBranchId,
    sessions: withLabels(sessions),
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt.toISOString(),
    whenLabel: eventWhenLabel(sessions),
    seats: e.seats,
    feeInr: e.feeInr,
    status: e.status as EventStatus,
    publishedAt: e.publishedAt?.toISOString() ?? null,
    cancelledAt: e.cancelledAt?.toISOString() ?? null,
    cancelNote: e.cancelNote,
    confirmed: c.confirmed,
    waitlist: c.waitlist,
    seatsLeft: seatsLeft(e.seats, c.confirmed),
    started: e.startsAt <= now,
    ended: e.endsAt <= now,
  };
}

const kindsAndTopics = () => ({
  kinds: EVENT_KINDS.map((k) => ({ key: k, label: EVENT_KIND_LABEL[k] })),
  topics: EVENT_TOPICS.map((t) => ({ key: t, label: EVENT_TOPIC_LABEL[t] })),
});

/** The host's events (upcoming first, then the last 60 days), with the form's choices. */
export async function hostEvents(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  now = new Date(),
  take = 200,
) {
  const host = await hostOf(db, userId, as);
  const rows = (await db.healthEvent.findMany({
    where: {
      ...hostWhere(host),
      endsAt: { gte: new Date(now.getTime() - 60 * 24 * HOUR) },
    },
    orderBy: { startsAt: "asc" },
    take,
  })) as EventRow[];
  const count = await counts(
    db,
    rows.map((r) => r.id),
  );
  const events = rows.map((r) => hostView(r, count(r.id), now));
  return {
    host: { as: host.as, name: host.name, approved: host.approved },
    upcoming: events.filter((e) => !e.ended && e.status !== "cancelled"),
    past: events.filter((e) => e.ended || e.status === "cancelled").reverse(),
    branches: host.as === "clinic" ? host.branches : [],
    ...kindsAndTopics(),
  };
}

/** @internal shared with camp-day.ts */
export async function ownEvent(
  db: PrismaClient,
  host: Host,
  id: string,
): Promise<EventRow> {
  const e = (await db.healthEvent.findFirst({
    where: { id, ...hostWhere(host) },
  })) as EventRow | null;
  if (!e) fail("EVENT_NOT_FOUND", "Event not found.", 404);
  return e;
}

function branchFor(host: Host, input: EventInput) {
  if (!input.clinicBranchId) return null;
  if (
    host.as !== "clinic" ||
    !host.branches.some((b) => b.id === input.clinicBranchId)
  )
    fail("EVENT_INVALID", "Choose one of your clinic's branches.");
  return input.clinicBranchId;
}

/** Create an event as a draft. It is seen only by the host until published. */
export async function createHealthEvent(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  raw: unknown,
  now = new Date(),
) {
  const host = await hostOf(db, userId, as);
  const input = validateEventInput(raw, now);
  const clinicBranchId = branchFor(host, input);
  const first = input.sessions[0]!;
  const last = input.sessions[input.sessions.length - 1]!;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const e = (await db.healthEvent.create({
        data: {
          slug: eventSlug(input.title, input.city, randomCode(4).toLowerCase()),
          hostKind: host.as,
          doctorProfileId: host.as === "doctor" ? host.doctorProfileId : null,
          clinicId: host.as === "clinic" ? host.clinicId : null,
          clinicBranchId,
          createdByUserId: userId,
          kind: input.kind,
          topic: input.topic,
          title: input.title,
          summary: input.summary,
          details: input.details,
          audience: input.audience,
          language: input.language,
          venue: input.venue,
          city: input.city,
          citySlug: slugifyPlace(input.city),
          mapUrl: input.mapUrl,
          sessions: input.sessions,
          startsAt: new Date(first.startsAt),
          endsAt: new Date(last.endsAt),
          seats: input.seats,
          feeInr: input.feeInr,
        },
      })) as EventRow;
      return { event: hostView(e, { confirmed: 0, waitlist: 0 }, now) };
    } catch (err) {
      if ((err as { code?: string }).code !== "P2002") throw err;
    }
  }
  fail("EVENT_SLUG", "Could not save the event. Please try again.", 409);
}

async function activeSignupUsers(
  db: PrismaClient,
  eventId: string,
): Promise<string[]> {
  const rows = await db.healthEventSignup.findMany({
    where: {
      eventId,
      status: { in: ["confirmed", "waitlist"] },
      userId: { not: null },
    },
    select: { userId: true },
  });
  return [...new Set(rows.flatMap((r) => (r.userId ? [r.userId] : [])))];
}

/** Edit an event. Seats cannot go below the places already taken; people who signed up are told when the time or place changes. */
export async function updateHealthEvent(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  id: string,
  raw: unknown,
  now = new Date(),
) {
  const host = await hostOf(db, userId, as);
  const e = await ownEvent(db, host, id);
  if (e.status === "cancelled")
    fail("EVENT_CLOSED", "A cancelled event cannot be changed.", 409);
  if (e.endsAt <= now) fail("EVENT_CLOSED", "This event has ended.", 409);
  const input = validateEventInput(raw, now);
  const clinicBranchId = branchFor(host, input);
  const c = (await counts(db, [e.id]))(e.id);
  if (input.seats < c.confirmed)
    fail(
      "EVENT_SEATS",
      `${c.confirmed} people already have a place. Seats cannot be fewer than that.`,
    );
  const before = readSessions(e.sessions);
  const whenChanged =
    JSON.stringify(before.map((s) => [s.startsAt, s.endsAt])) !==
    JSON.stringify(input.sessions.map((s) => [s.startsAt, s.endsAt]));
  const placeChanged = e.venue !== input.venue || e.city !== input.city;
  const updated = (await db.healthEvent.update({
    where: { id: e.id },
    data: {
      clinicBranchId,
      kind: input.kind,
      topic: input.topic,
      title: input.title,
      summary: input.summary,
      details: input.details,
      audience: input.audience,
      language: input.language,
      venue: input.venue,
      city: input.city,
      citySlug: slugifyPlace(input.city),
      mapUrl: input.mapUrl,
      sessions: input.sessions,
      startsAt: new Date(input.sessions[0]!.startsAt),
      endsAt: new Date(input.sessions[input.sessions.length - 1]!.endsAt),
      seats: input.seats,
      feeInr: input.feeInr,
    },
  })) as EventRow;
  if (updated.status === "published") {
    if (input.seats > e.seats) await promoteWaitlist(db, e.id, now);
    if (whenChanged || placeChanged) {
      const what = [
        whenChanged ? eventWhenLabel(input.sessions) : null,
        placeChanged ? `${input.venue}, ${input.city}` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      for (const uid of await activeSignupUsers(db, e.id)) {
        await notifyUser(db, {
          userId: uid,
          kind: "reminder",
          title: `Change to ${updated.title}`,
          body: `Now: ${what}. Your place is kept.`,
          href: "/patient/events",
        });
      }
    }
  }
  return { event: hostView(updated, (await counts(db, [e.id]))(e.id), now) };
}

/** Publish a draft, or cancel an event (everyone who signed up is told, with the host's note). */
export async function setHealthEventStatus(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  id: string,
  raw: unknown,
  now = new Date(),
) {
  const host = await hostOf(db, userId, as);
  const e = await ownEvent(db, host, id);
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const action = r.action;
  if (action === "publish") {
    if (e.status !== "draft")
      fail("EVENT_STATE", "Only a draft can be published.", 409);
    if (!host.approved)
      fail(
        "EVENT_NOT_APPROVED",
        "Your profile has to be approved before events can be shown to patients.",
        403,
      );
    if (e.startsAt <= now)
      fail(
        "EVENT_PAST",
        "The first session has already started. Change the date first.",
        409,
      );
    const u = (await db.healthEvent.update({
      where: { id: e.id },
      data: { status: "published", publishedAt: now },
    })) as EventRow;
    return { event: hostView(u, (await counts(db, [e.id]))(e.id), now) };
  }
  if (action === "cancel") {
    if (e.status === "cancelled")
      fail("EVENT_STATE", "This event is already cancelled.", 409);
    if (e.endsAt <= now) fail("EVENT_CLOSED", "This event has ended.", 409);
    const note = optText(r.note, "The note", 300);
    const u = (await db.healthEvent.update({
      where: { id: e.id },
      data: { status: "cancelled", cancelledAt: now, cancelNote: note },
    })) as EventRow;
    for (const uid of await activeSignupUsers(db, e.id)) {
      await notifyUser(db, {
        userId: uid,
        kind: "reminder",
        title: `${e.title} is cancelled`,
        body: note
          ? `${host.name}: ${note}`
          : `${host.name} has cancelled this event. We are sorry for the trouble.`,
        href: "/patient/events",
      });
    }
    return { event: hostView(u, (await counts(db, [e.id]))(e.id), now) };
  }
  fail("EVENT_INVALID", "Choose publish or cancel.");
}

export type HostSignupView = {
  id: string;
  attendeeName: string;
  bookedBy: string | null;
  phone: string | null;
  status: SignupStatus;
  code: string;
  createdAt: string;
};

/** Who has signed up: places first in booking order, then the waitlist, then cancellations. */
export async function healthEventSignups(
  db: PrismaClient,
  userId: string,
  as: EventHostAs,
  id: string,
  now = new Date(),
) {
  const host = await hostOf(db, userId, as);
  const e = await ownEvent(db, host, id);
  const rows = await db.healthEventSignup.findMany({
    where: { eventId: e.id },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      who: true,
      attendeeName: true,
      phone: true,
      status: true,
      code: true,
      createdAt: true,
      user: { select: { name: true } },
    },
  });
  const order: Record<string, number> = {
    confirmed: 0,
    waitlist: 1,
    cancelled: 2,
  };
  const signups: HostSignupView[] = rows
    .map((s) => ({
      id: s.id,
      attendeeName: s.attendeeName,
      bookedBy: s.who === "self" || !s.user ? null : s.user.name,
      phone: s.phone,
      status: s.status as SignupStatus,
      code: s.code,
      createdAt: s.createdAt.toISOString(),
    }))
    .sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3));
  return { event: hostView(e, (await counts(db, [e.id]))(e.id), now), signups };
}

// ---------------------------------------------------------------------------
// Public

export type PublicEventCard = {
  slug: string;
  path: string;
  kind: EventKind;
  kindLabel: string;
  topic: EventTopic;
  topicLabel: string;
  title: string;
  summary: string;
  city: string;
  citySlug: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  whenLabel: string;
  sessionCount: number;
  seats: number;
  seatsLeft: number;
  waitlist: number;
  feeInr: number;
  hostName: string;
  hostPath: string;
  hostKind: EventHostAs;
};

async function hostNames(db: PrismaClient, rows: EventRow[]) {
  const docIds = [
    ...new Set(
      rows.map((r) => r.doctorProfileId).filter((x): x is string => !!x),
    ),
  ];
  const clinicIds = [
    ...new Set(rows.map((r) => r.clinicId).filter((x): x is string => !!x)),
  ];
  const [docs, clinics] = await Promise.all([
    docIds.length
      ? db.doctorProfile.findMany({
          where: { id: { in: docIds } },
          select: {
            id: true,
            slug: true,
            displayName: true,
            user: { select: { name: true } },
          },
        })
      : [],
    clinicIds.length
      ? db.clinic.findMany({
          where: { id: { in: clinicIds } },
          select: { id: true, slug: true, name: true },
        })
      : [],
  ]);
  const d = new Map(
    docs.map((x) => [
      x.id,
      {
        name: x.displayName || x.user.name || "Doctor",
        path: `/doctor/${x.slug}`,
      },
    ]),
  );
  const c = new Map(
    clinics.map((x) => [x.id, { name: x.name, path: `/clinic/${x.slug}` }]),
  );
  return (r: EventRow) =>
    (r.doctorProfileId
      ? d.get(r.doctorProfileId)
      : r.clinicId
        ? c.get(r.clinicId)
        : null) ?? { name: "DoctorX", path: "/" };
}

function card(
  r: EventRow,
  c: { confirmed: number; waitlist: number },
  host: { name: string; path: string },
): PublicEventCard {
  const sessions = readSessions(r.sessions);
  return {
    slug: r.slug,
    path: `/events/${r.slug}`,
    kind: r.kind as EventKind,
    kindLabel: EVENT_KIND_LABEL[r.kind as EventKind] ?? r.kind,
    topic: r.topic as EventTopic,
    topicLabel: EVENT_TOPIC_LABEL[r.topic as EventTopic] ?? r.topic,
    title: r.title,
    summary: r.summary,
    city: r.city,
    citySlug: r.citySlug,
    venue: r.venue,
    startsAt: r.startsAt.toISOString(),
    endsAt: r.endsAt.toISOString(),
    whenLabel: eventWhenLabel(sessions),
    sessionCount: sessions.length,
    seats: r.seats,
    seatsLeft: seatsLeft(r.seats, c.confirmed),
    waitlist: c.waitlist,
    feeInr: r.feeInr,
    hostName: host.name,
    hostPath: host.path,
    hostKind: r.hostKind as EventHostAs,
  };
}

/** Public: published events that have not started yet, soonest first, with the cities that have events. */
export async function publicHealthEvents(
  db: PrismaClient,
  filter: {
    city?: string | null;
    kind?: string | null;
    topic?: string | null;
  } = {},
  now = new Date(),
) {
  const base = { status: "published", startsAt: { gt: now } };
  const kind = EVENT_KINDS.includes(filter.kind as EventKind)
    ? (filter.kind as EventKind)
    : null;
  const topic = EVENT_TOPICS.includes(filter.topic as EventTopic)
    ? (filter.topic as EventTopic)
    : null;
  const citySlug = filter.city ? slugifyPlace(filter.city) : null;
  const [rows, cityRows] = await Promise.all([
    db.healthEvent.findMany({
      where: {
        ...base,
        ...(kind ? { kind } : {}),
        ...(topic ? { topic } : {}),
        ...(citySlug ? { citySlug } : {}),
      },
      orderBy: { startsAt: "asc" },
      take: 100,
    }) as Promise<EventRow[]>,
    db.healthEvent.groupBy({
      by: ["citySlug", "city"],
      where: base,
      _count: { _all: true },
    }),
  ]);
  const [count, host] = await Promise.all([
    counts(
      db,
      rows.map((r) => r.id),
    ),
    hostNames(db, rows),
  ]);
  const cities = new Map<
    string,
    { city: string; citySlug: string; count: number }
  >();
  for (const r of cityRows) {
    const c = cities.get(r.citySlug) ?? {
      city: r.city,
      citySlug: r.citySlug,
      count: 0,
    };
    c.count += r._count._all;
    cities.set(r.citySlug, c);
  }
  return {
    events: rows.map((r) => card(r, count(r.id), host(r))),
    cities: [...cities.values()].sort(
      (a, b) => b.count - a.count || a.city.localeCompare(b.city),
    ),
    city: citySlug ? (cities.get(citySlug)?.city ?? null) : null,
    ...kindsAndTopics(),
  };
}

export type PublicEventDetail = PublicEventCard & {
  details: string;
  audience: string | null;
  language: string | null;
  mapUrl: string | null;
  sessions: EventSessionView[];
  status: "published" | "cancelled";
  cancelNote: string | null;
  open: boolean;
  ended: boolean;
};

export type EventPersonView = {
  who: string;
  name: string;
  signup: {
    id: string;
    status: SignupStatus;
    code: string;
    position: number | null;
  } | null;
};

async function viewerPeople(
  db: PrismaClient,
  userId: string,
  eventId: string,
): Promise<EventPersonView[]> {
  const [user, profile, signups, waitlist] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.patientProfile.findUnique({
      where: { userId },
      select: {
        familyMembers: {
          orderBy: { createdAt: "asc" },
          select: { id: true, fullName: true },
        },
      },
    }),
    db.healthEventSignup.findMany({
      where: { eventId, userId },
      select: { id: true, who: true, status: true, code: true },
    }),
    db.healthEventSignup.findMany({
      where: { eventId, status: "waitlist" },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    }),
  ]);
  const place = new Map(waitlist.map((w, i) => [w.id, i + 1]));
  const byWho = new Map(signups.map((s) => [s.who, s]));
  const people = [
    { who: "self", name: user?.name || "You" },
    ...(profile?.familyMembers ?? []).map((m) => ({
      who: m.id,
      name: m.fullName,
    })),
  ];
  return people.map((p) => {
    const s = byWho.get(p.who);
    return {
      ...p,
      signup:
        s && s.status !== "cancelled"
          ? {
              id: s.id,
              status: s.status as SignupStatus,
              code: s.code,
              position: place.get(s.id) ?? null,
            }
          : null,
    };
  });
}

async function publicRow(
  db: PrismaClient,
  slug: string,
): Promise<EventRow | null> {
  return (await db.healthEvent.findFirst({
    where: {
      slug,
      status: { in: ["published", "cancelled"] },
      publishedAt: { not: null },
    },
  })) as EventRow | null;
}

/** Public: one event. With a signed-in viewer, also their own and their family's places. */
export async function publicHealthEvent(
  db: PrismaClient,
  slug: string,
  viewerUserId?: string | null,
  now = new Date(),
) {
  const r = await publicRow(db, slug);
  if (!r) return null;
  const [count, host] = await Promise.all([
    counts(db, [r.id]),
    hostNames(db, [r]),
  ]);
  const base = card(r, count(r.id), host(r));
  const event: PublicEventDetail = {
    ...base,
    details: r.details,
    audience: r.audience,
    language: r.language,
    mapUrl: r.mapUrl,
    sessions: withLabels(readSessions(r.sessions)),
    status: r.status as "published" | "cancelled",
    cancelNote: r.cancelNote,
    open: r.status === "published" && r.startsAt > now,
    ended: r.endsAt <= now,
  };
  const people = viewerUserId
    ? await viewerPeople(db, viewerUserId, r.id)
    : null;
  return { event, people };
}

/** Public: true when a published (or cancelled after publishing) event has this slug. For the 404 check. */
export async function healthEventExists(
  db: PrismaClient,
  slug: string,
): Promise<boolean> {
  return (await publicRow(db, slug)) != null;
}

/** Public: true when a city has upcoming events. */
export async function healthEventCityExists(
  db: PrismaClient,
  citySlug: string,
  now = new Date(),
): Promise<boolean> {
  return (
    (await db.healthEvent.count({
      where: { citySlug, status: "published", startsAt: { gt: now } },
    })) > 0
  );
}

/** Pure: the .ics text for every session of an event. */
export function buildEventIcs(
  e: {
    slug: string;
    title: string;
    venue: string;
    city: string;
    summary: string;
    mapUrl: string | null;
    hostName: string;
  },
  sessions: EventSession[],
  now = new Date(),
): string {
  const url = appLink(`/events/${e.slug}`);
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DoctorX//Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  sessions.forEach((s, i) => {
    const title =
      sessions.length > 1
        ? `${e.title} (session ${i + 1} of ${sessions.length})`
        : e.title;
    const desc = [
      e.summary,
      s.topic ? `This session: ${s.topic}` : null,
      `By ${e.hostName}`,
      e.mapUrl ? `Directions: ${e.mapUrl}` : null,
      url,
    ]
      .filter(Boolean)
      .join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:event-${e.slug}-${s.id}@docbook`,
      `DTSTAMP:${icsStamp(now)}`,
      `DTSTART:${icsStamp(new Date(s.startsAt))}`,
      `DTEND:${icsStamp(new Date(s.endsAt))}`,
      `SUMMARY:${icsEscape(title)}`,
      `LOCATION:${icsEscape(`${e.venue}, ${e.city}`)}`,
      `DESCRIPTION:${icsEscape(desc)}`,
      `URL:${url}`,
      "STATUS:CONFIRMED",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "TRIGGER:-PT2H",
      `DESCRIPTION:${icsEscape(title)}`,
      "END:VALARM",
      "END:VEVENT",
    );
  });
  lines.push("END:VCALENDAR");
  return lines.map(icsFold).join("\r\n") + "\r\n";
}

/** Public: the calendar file for a published event. */
export async function healthEventCalendar(
  db: PrismaClient,
  slug: string,
  now = new Date(),
) {
  const r = await publicRow(db, slug);
  if (!r || r.status !== "published")
    fail("EVENT_NOT_FOUND", "Event not found.", 404);
  const host = (await hostNames(db, [r]))(r);
  return {
    fileName: `${r.slug}.ics`,
    body: buildEventIcs(
      { ...r, hostName: host.name },
      readSessions(r.sessions),
      now,
    ),
  };
}

// ---------------------------------------------------------------------------
// Patients

/** @internal shared with camp-day.ts */
export async function lockEvent(tx: PrismaClient, eventId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`health_event:${eventId}`}))`;
}

/**
 * Book a place for yourself or a family member. With no seats left the
 * person joins the waitlist instead. Booking closes when the first session
 * starts.
 */
export async function signUpForHealthEvent(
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
  const who = typeof r.who === "string" && r.who ? r.who : "self";
  const e = await publicRow(db, slug);
  if (!e) fail("EVENT_NOT_FOUND", "Event not found.", 404);
  if (e.status !== "published")
    fail("EVENT_CLOSED", "This event is cancelled.", 409);
  if (e.startsAt <= now)
    fail("EVENT_CLOSED", "Booking has closed: the event has started.", 409);
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { name: true, phone: true },
  });
  if (!user) fail("USER_NOT_FOUND", "Please sign in again.", 401);
  let attendeeName = user.name || "Patient";
  let familyMemberId: string | null = null;
  if (who !== "self") {
    const m = await db.patientFamilyMember.findFirst({
      where: { id: who, patientProfile: { userId } },
      select: { id: true, fullName: true },
    });
    if (!m)
      fail("EVENT_INVALID", "Choose yourself or one of your family members.");
    attendeeName = m.fullName;
    familyMemberId = m.id;
  }
  const result = await db.$transaction(async (tx) => {
    await lockEvent(tx as unknown as PrismaClient, e.id);
    const existing = await tx.healthEventSignup.findUnique({
      where: { eventId_userId_who: { eventId: e.id, userId, who } },
    });
    if (existing && existing.status !== "cancelled")
      fail(
        "EVENT_ALREADY",
        `${attendeeName} is already ${existing.status === "confirmed" ? "booked" : "on the waitlist"}.`,
        409,
      );
    const confirmed = await tx.healthEventSignup.count({
      where: { eventId: e.id, status: "confirmed" },
    });
    const status: SignupStatus = confirmed < e.seats ? "confirmed" : "waitlist";
    const data = {
      status,
      attendeeName,
      familyMemberId,
      phone: user.phone,
      cancelledAt: null,
    };
    if (existing) {
      return tx.healthEventSignup.update({
        where: { id: existing.id },
        data: { ...data, createdAt: now },
      });
    }
    for (let attempt = 0; ; attempt++) {
      try {
        return await tx.healthEventSignup.create({
          data: {
            ...data,
            eventId: e.id,
            userId,
            who,
            code: randomCode(6),
            createdAt: now,
          },
        });
      } catch (err) {
        if ((err as { code?: string }).code !== "P2002" || attempt >= 4)
          throw err;
      }
    }
  });
  const when = eventWhenLabel(readSessions(e.sessions));
  if (result.status === "confirmed") {
    await notifyUser(db, {
      userId,
      kind: "reminder",
      title: `${attendeeName} has a place at ${e.title}`,
      body: `${when}, ${e.venue}. We will remind you the day before.`,
      href: "/patient/events",
    });
  } else {
    const position = await db.healthEventSignup.count({
      where: {
        eventId: e.id,
        status: "waitlist",
        createdAt: { lte: result.createdAt },
      },
    });
    await notifyUser(db, {
      userId,
      kind: "reminder",
      title: `${attendeeName} is on the waitlist for ${e.title}`,
      body: `Number ${position} in line. We will tell you if a place opens up.`,
      href: "/patient/events",
    });
  }
  return {
    status: result.status as SignupStatus,
    people: await viewerPeople(db, userId, e.id),
  };
}

/** Give up a place (or leave the waitlist). The next person on the waitlist gets the place. */
export async function cancelHealthEventSignup(
  db: PrismaClient,
  userId: string,
  signupId: string,
  now = new Date(),
) {
  const s = await db.healthEventSignup.findFirst({
    where: { id: signupId, userId },
    include: {
      event: { select: { id: true, startsAt: true, status: true, slug: true } },
    },
  });
  if (!s) fail("SIGNUP_NOT_FOUND", "Booking not found.", 404);
  if (s.status === "cancelled")
    fail("SIGNUP_STATE", "This booking is already cancelled.", 409);
  if (s.event.startsAt <= now)
    fail("EVENT_CLOSED", "The event has started.", 409);
  await db.healthEventSignup.update({
    where: { id: s.id },
    data: { status: "cancelled", cancelledAt: now },
  });
  if (s.status === "confirmed" && s.event.status === "published")
    await promoteWaitlist(db, s.event.id, now);
  return { ok: true, people: await viewerPeople(db, userId, s.event.id) };
}

/** Move people up from the waitlist while there are free places, telling each one. */
export async function promoteWaitlist(
  db: PrismaClient,
  eventId: string,
  now = new Date(),
) {
  const moved = await db.$transaction(async (tx) => {
    await lockEvent(tx as unknown as PrismaClient, eventId);
    const e = await tx.healthEvent.findUnique({
      where: { id: eventId },
      select: { seats: true, status: true, startsAt: true },
    });
    if (!e || e.status !== "published" || e.startsAt <= now) return [];
    const confirmed = await tx.healthEventSignup.count({
      where: { eventId, status: "confirmed" },
    });
    const free = e.seats - confirmed;
    if (free <= 0) return [];
    const next = await tx.healthEventSignup.findMany({
      where: { eventId, status: "waitlist", userId: { not: null } },
      orderBy: { createdAt: "asc" },
      take: free,
      select: { id: true, userId: true, attendeeName: true },
    });
    if (next.length)
      await tx.healthEventSignup.updateMany({
        where: { id: { in: next.map((n) => n.id) } },
        data: { status: "confirmed" },
      });
    return next;
  });
  if (!moved.length) return 0;
  const e = await db.healthEvent.findUnique({
    where: { id: eventId },
    select: { title: true, venue: true, sessions: true },
  });
  for (const m of moved) {
    if (!m.userId) continue;
    await notifyUser(db, {
      userId: m.userId,
      kind: "reminder",
      title: `A place opened up: ${m.attendeeName} is booked for ${e?.title ?? "the event"}`,
      body: `${eventWhenLabel(readSessions(e?.sessions))}, ${e?.venue ?? ""}. If you can no longer go, please give up the place so someone else can come.`,
      href: "/patient/events",
    });
  }
  return moved.length;
}

export type MyEventSignupView = {
  id: string;
  status: SignupStatus;
  code: string;
  attendeeName: string;
  who: string;
  position: number | null;
  /** Plan K2: came to at least one session. */
  checkedIn: boolean;
  /** Plan K2: readings taken at the camp. */
  reading: CampReadingView | null;
  /** Plan K3: the thank-you, leaflets and feedback, once this booking came. */
  after: EventAfterView | null;
  /** Plan K3: a certificate is ready (class series attended well). */
  certificate: boolean;
  event: PublicEventCard & {
    sessions: EventSessionView[];
    mapUrl: string | null;
    status: EventStatus;
    cancelNote: string | null;
    started: boolean;
    ended: boolean;
  };
};

/** Your bookings and waitlist places: upcoming first, then the last 90 days. */
export async function myHealthEvents(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const rows = await db.healthEventSignup.findMany({
    where: {
      userId,
      status: { in: ["confirmed", "waitlist"] },
      event: {
        status: { in: ["published", "cancelled"] },
        endsAt: { gte: new Date(now.getTime() - 90 * 24 * HOUR) },
      },
    },
    include: { event: true, reading: true },
    orderBy: { event: { startsAt: "asc" } },
  });
  const events = [
    ...new Map(rows.map((r) => [r.event.id, r.event as EventRow])).values(),
  ];
  const came = new Set(
    rows.filter((r) => r.checkedInAt).map((r) => r.event.id),
  );
  const [count, host, waitlists, after] = await Promise.all([
    counts(
      db,
      events.map((e) => e.id),
    ),
    hostNames(db, events),
    db.healthEventSignup.findMany({
      where: { eventId: { in: events.map((e) => e.id) }, status: "waitlist" },
      orderBy: { createdAt: "asc" },
      select: { id: true, eventId: true },
    }),
    afterViews(db, userId, events, came, now),
  ]);
  const position = new Map<string, number>();
  const seen = new Map<string, number>();
  for (const w of waitlists) {
    const n = (seen.get(w.eventId) ?? 0) + 1;
    seen.set(w.eventId, n);
    position.set(w.id, n);
  }
  const list: MyEventSignupView[] = rows.map((r) => {
    const e = r.event as EventRow;
    return {
      id: r.id,
      status: r.status as SignupStatus,
      code: r.code,
      attendeeName: r.attendeeName,
      who: r.who,
      position: position.get(r.id) ?? null,
      checkedIn: r.checkedInAt != null,
      reading: readingView(r.reading),
      after: r.checkedInAt ? (after.get(e.id) ?? null) : null,
      certificate:
        r.status === "confirmed" &&
        certificateEligible(
          e.kind,
          readSessions(e.sessions).length,
          r.attendedSessionIds.length,
          e.endsAt <= now,
        ),
      event: {
        ...card(e, count(e.id), host(e)),
        sessions: withLabels(readSessions(e.sessions)),
        mapUrl: e.mapUrl,
        status: e.status as EventStatus,
        cancelNote: e.cancelNote,
        started: e.startsAt <= now,
        ended: e.endsAt <= now,
      },
    };
  });
  return {
    upcoming: list.filter((s) => !s.event.ended),
    past: list.filter((s) => s.event.ended).reverse(),
  };
}

// ---------------------------------------------------------------------------
// Reminders

async function claim(db: PrismaClient, userId: string, key: string) {
  const r = await db.patientMoment.createMany({
    data: [{ userId, key, notifiedAt: new Date() }],
    skipDuplicates: true,
  });
  return r.count > 0;
}

/**
 * Reminders for booked places: at 6 pm the evening before each session and two
 * hours before it. One message per account per session, naming everyone
 * booked. Each goes once per session time; a place booked after a reminder
 * time does not get that reminder.
 */
export async function sendHealthEventReminders(
  db: PrismaClient,
  now = new Date(),
) {
  const events = (await db.healthEvent.findMany({
    where: {
      status: "published",
      endsAt: { gt: now },
      startsAt: { lte: new Date(now.getTime() + 120 * 24 * HOUR) },
    },
    take: 300,
  })) as EventRow[];
  let sent = 0;
  for (const e of events) {
    const due = readSessions(e.sessions).filter((s) => {
      const start = new Date(s.startsAt);
      return start > now && start.getTime() - now.getTime() <= 30 * HOUR;
    });
    if (!due.length) continue;
    const signups = await db.healthEventSignup.findMany({
      where: { eventId: e.id, status: "confirmed", userId: { not: null } },
      select: { userId: true, attendeeName: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    for (const s of due) {
      const start = new Date(s.startsAt);
      const times = sessionReminderTimes(start);
      for (const [which, at] of [
        ["eve", times.eve],
        ["soon", times.soon],
      ] as const) {
        if (at > now) continue;
        if (which === "eve" && times.soon <= now) continue;
        const byUser = new Map<string, string[]>();
        for (const x of signups) {
          if (x.createdAt >= at || !x.userId) continue;
          byUser.set(x.userId, [
            ...(byUser.get(x.userId) ?? []),
            x.attendeeName,
          ]);
        }
        for (const [uid, names] of byUser) {
          if (
            !(await claim(
              db,
              uid,
              `evt:${e.id}:${s.id}:${s.startsAt}:${which}`,
            ))
          )
            continue;
          const who =
            names.length > 1
              ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
              : names[0];
          await notifyUser(db, {
            userId: uid,
            kind: "reminder",
            title:
              which === "eve"
                ? `Tomorrow: ${e.title}`
                : `In 2 hours: ${e.title}`,
            body: `${eventTimeLabel(start)} at ${e.venue}, ${e.city}. Booked for ${who}.${e.feeInr ? ` Fee ₹${e.feeInr}, paid at the venue.` : ""}`,
            href: "/patient/events",
          });
          sent++;
        }
      }
    }
  }
  return { eventReminders: sent };
}
