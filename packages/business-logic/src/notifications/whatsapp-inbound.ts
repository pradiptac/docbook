import { createHmac, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { createHold, confirmHold, expireStaleHolds } from "../appointments/service";
import { cancelVisit } from "../appointments/changes";
import { confirmVisitByPatient } from "../appointments/confirmation";
import { searchDoctors } from "../discovery/service";
import { takeRateLimitAsync } from "../security/rate-limit";
import { getSystemSetting } from "../settings/service";
import {
  WA_STATE_TTL_MS,
  decodeWaState,
  encodeWaState,
  formatWaDoctors,
  formatWaVisits,
  isUpcomingActive,
  maskPhone,
  normalizeWaPhone,
  parseWhatsAppIntent,
  phoneLookupVariants,
  waHelpText,
  waMenuText,
  waStatusLabel,
  WA_INTENT_LABEL,
  type WaIntent,
  type WaState,
} from "./whatsapp-assistant";

export type WhatsAppInboundPayload = {
  fromPhone: string;
  body: string;
  providerSid?: string;
};

/**
 * Parse simple booking commands:
 * BOOK <doctorSlug> <ISO-startsAt>
 * CONFIRM <holdId>
 */
export function parseWhatsAppBookingCommand(body: string):
  | { kind: "book"; doctorSlug: string; startsAt: string }
  | { kind: "confirm"; holdId: string }
  | { kind: "unknown" } {
  const text = body.trim().replace(/\s+/g, " ");
  const book = /^BOOK\s+(\S+)\s+(\S+)/i.exec(text);
  if (book?.[1] && book[2]) {
    return { kind: "book", doctorSlug: book[1], startsAt: book[2] };
  }
  const confirm = /^CONFIRM\s+(\S+)/i.exec(text);
  if (confirm?.[1]) {
    return { kind: "confirm", holdId: confirm[1] };
  }
  return { kind: "unknown" };
}

export function verifyTwilioWhatsAppSignature(opts: {
  authToken: string;
  url: string;
  params: Record<string, string>;
  signature: string | null;
}): boolean {
  if (!opts.signature) return false;
  const sorted = Object.keys(opts.params)
    .sort()
    .map((k) => `${k}${opts.params[k]}`)
    .join("");
  const expected = createHmac("sha1", opts.authToken)
    .update(opts.url + sorted)
    .digest("base64");
  try {
    const a = Buffer.from(expected);
    const b = Buffer.from(opts.signature);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

const IST_FMT = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

function istLabel(d: Date | string): string {
  return IST_FMT.format(new Date(d));
}

function feeLabel(paise: number | null): string | null {
  if (paise == null) return null;
  if (paise === 0) return "Free";
  return `Rs ${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

function appBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/**
 * The one account whose phone is this number and was verified by OTP. Two
 * matching accounts is ambiguous, so nothing personal is shown then.
 */
async function resolvePatientByPhone(db: PrismaClient, phone: string) {
  const variants = phoneLookupVariants(phone);
  if (!variants.length) return null;
  const users = await db.user.findMany({
    where: { phone: { in: variants }, phoneVerifiedAt: { not: null } },
    select: { id: true, phone: true, name: true },
    take: 2,
  });
  return users.length === 1 ? users[0]! : null;
}

async function knownCities(db: PrismaClient): Promise<string[]> {
  const rows = await db.doctorPracticeLocation.findMany({
    where: { doctor: { verificationStatus: "APPROVED", isDemo: false } },
    distinct: ["city"],
    select: { city: true },
    take: 500,
  });
  return rows.map((r) => r.city).filter(Boolean);
}

/** Conversation state from this phone's last message in the past 30 minutes. */
async function previousState(db: PrismaClient, fromPhone: string, beforeId: string, now: Date): Promise<WaState> {
  const variants = phoneLookupVariants(fromPhone);
  const prev = await db.whatsAppInboundEvent.findFirst({
    where: {
      fromPhone: { in: variants.length ? variants : [fromPhone] },
      id: { not: beforeId },
      createdAt: { gte: new Date(now.getTime() - WA_STATE_TTL_MS) },
    },
    orderBy: { createdAt: "desc" },
    select: { status: true },
  });
  return decodeWaState(prev?.status);
}

async function upcomingVisits(db: PrismaClient, userId: string, now: Date, take = 3) {
  await expireStaleHolds(db).catch(() => undefined);
  const rows = await db.appointment.findMany({
    where: {
      patientUserId: userId,
      status: { in: ["CONFIRMED", "PENDING_CONFIRMATION", "CHECKED_IN"] },
      startsAt: { gt: now },
    },
    orderBy: { startsAt: "asc" },
    take,
    select: {
      id: true,
      status: true,
      startsAt: true,
      doctor: { select: { displayName: true, user: { select: { name: true } } } },
      familyMember: { select: { fullName: true, relationship: true } },
    },
  });
  return rows.filter((r) => isUpcomingActive(r, now));
}

function visitLines(rows: Awaited<ReturnType<typeof upcomingVisits>>) {
  const base = appBaseUrl();
  return rows.map((r) => ({
    when: istLabel(r.startsAt),
    doctor: r.doctor.displayName?.trim() || r.doctor.user.name || "your doctor",
    forName: r.familyMember && r.familyMember.relationship !== "SELF" ? r.familyMember.fullName : null,
    link: `${base}/patient/visit/${r.id}`,
  }));
}

async function findDoctorsReply(db: PrismaClient, query: string, city: string): Promise<string> {
  const page = await searchDoctors(db, { q: query, city, limit: 3 });
  const rows = page.results.slice(0, 3);
  if (!rows.length) {
    return `No doctors found for "${query}" in ${city}. Try another city or a simpler word, like "dentist" or "skin".`;
  }
  const base = appBaseUrl();
  return formatWaDoctors(
    rows.map((d) => ({
      name: d.displayName ?? "Doctor",
      speciality: d.specialities[0]?.name ?? null,
      feeLabel: feeLabel(d.consultationFeePaise),
      nextLabel: d.nextAvailableAt ? istLabel(d.nextAvailableAt) : null,
      link: `${base}/book/${d.slug}`,
    })),
    `Doctors for "${query}" in ${city}:`,
  );
}

type Outcome = { status: string; reply: string; holdId?: string; error?: string };

const NO_ACCOUNT =
  "We could not find a Docbook account with this verified number. Sign in on the app or website and verify your phone, then try again.";

async function handleIntent(
  db: PrismaClient,
  intent: WaIntent,
  ctx: { fromPhone: string; eventId: string; state: WaState; cities: string[]; now: Date },
): Promise<Outcome> {
  const { state, now } = ctx;

  // Replies that only make sense in the middle of a conversation.
  if (intent.kind === "unknown" && state?.kind === "await_city" && intent.text) {
    const city = parseWhatsAppIntent(`x in ${intent.text}`, ctx.cities);
    const cityName = city.kind === "find" && city.city ? city.city : intent.text;
    return { status: "REPLIED", reply: await findDoctorsReply(db, state.query, cityName) };
  }
  if (intent.kind === "unknown" && state?.kind === "await_query" && intent.text) {
    intent = parseWhatsAppIntent(`find ${intent.text}`, ctx.cities);
  }
  if (intent.kind === "cancel_pick" && state?.kind !== "await_cancel") {
    intent = { kind: "cancel_list" };
  }

  switch (intent.kind) {
    case "menu":
      return { status: "REPLIED", reply: waMenuText() };
    case "support": {
      const [phone, email] = await Promise.all([
        getSystemSetting(db, "general.support_phone").catch(() => null),
        getSystemSetting(db, "general.support_email").catch(() => null),
      ]);
      const ways = [phone ? `call ${phone}` : null, email ? `email ${email}` : null].filter(Boolean).join(" or ");
      return {
        status: "SUPPORT",
        reply: ways
          ? `Our support team can help: ${ways}. You can also write here and we will get back to you.`
          : "Our support team will get back to you here soon.",
      };
    }
    case "find": {
      if (!intent.query) {
        return { status: encodeWaState({ kind: "await_query" }), reply: 'What do you need? For example "dentist in Pune" or "skin doctor Bengaluru".' };
      }
      if (!intent.city) {
        return { status: encodeWaState({ kind: "await_city", query: intent.query }), reply: "Which city?" };
      }
      return { status: "REPLIED", reply: await findDoctorsReply(db, intent.query, intent.city) };
    }
    case "unknown":
      return { status: "IGNORED", reply: waHelpText(), error: "Unrecognised message." };
    default:
      break;
  }

  // Everything below acts on the sender's own account only.
  const patient = await resolvePatientByPhone(db, ctx.fromPhone);
  if (!patient) return { status: "FAILED", reply: NO_ACCOUNT, error: "No verified account for this phone." };

  switch (intent.kind) {
    case "visits": {
      const rows = await upcomingVisits(db, patient.id, now);
      if (!rows.length) return { status: "REPLIED", reply: "You have no upcoming visits. Reply 1 to find a doctor." };
      return { status: "REPLIED", reply: formatWaVisits(visitLines(rows), { heading: "Your upcoming visits:" }) };
    }
    case "cancel_list": {
      const rows = await upcomingVisits(db, patient.id, now, 5);
      if (!rows.length) return { status: "REPLIED", reply: "You have no upcoming visits to cancel." };
      return {
        status: encodeWaState({ kind: "await_cancel", ids: rows.map((r) => r.id) }),
        reply: formatWaVisits(visitLines(rows), {
          heading: "Which visit do you want to cancel?",
          numbered: true,
          footer: 'Reply "cancel 1" for the first one. Refunds follow the doctor\'s cancellation policy.',
        }),
      };
    }
    case "cancel_pick": {
      const ids = state?.kind === "await_cancel" ? state.ids : [];
      const id = ids[intent.index - 1];
      if (!id) return { status: "REPLIED", reply: `Please reply with a number from 1 to ${ids.length}, like "cancel 1".` };
      const owned = await db.appointment.findFirst({ where: { id, patientUserId: patient.id }, select: { id: true } });
      if (!owned) return { status: "FAILED", reply: "That visit was not found.", error: "Visit not owned by sender." };
      try {
        const res = await cancelVisit(db, patient.id, id, { reason: "Cancelled on WhatsApp" }, undefined, now);
        const refund =
          res.refund.refundedPaise > 0 ? ` A refund of ${feeLabel(res.refund.refundedPaise)} is on its way.` : "";
        return { status: "CANCELLED", reply: `Your visit on ${istLabel(res.appointment.startsAt)} is cancelled.${refund}`, holdId: id };
      } catch (err) {
        const message = err instanceof Error ? err.message : "This visit cannot be cancelled now.";
        return { status: "FAILED", reply: `Could not cancel: ${message}`, error: message };
      }
    }
    case "yes": {
      const next = await db.appointment.findFirst({
        where: {
          patientUserId: patient.id,
          status: "CONFIRMED",
          startsAt: { gt: now, lte: new Date(now.getTime() + 30 * 3_600_000) },
        },
        orderBy: { startsAt: "asc" },
        select: { id: true, startsAt: true },
      });
      if (!next) return { status: "REPLIED", reply: "You have no visit in the next 30 hours to confirm. Reply 2 to see your visits." };
      try {
        await confirmVisitByPatient(db, next.id, now);
        return { status: "CONFIRMED", reply: `Thank you. Your visit on ${istLabel(next.startsAt)} is confirmed.`, holdId: next.id };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Could not confirm.";
        return { status: "FAILED", reply: message, error: message };
      }
    }
    case "no":
      return { status: "REPLIED", reply: 'No problem. To cancel, reply 3 and then "cancel 1" (or the number shown). Reply 2 to see your visits.' };
    case "book": {
      try {
        const hold = await createHold(db, patient.id, {
          doctorSlug: intent.doctorSlug,
          startsAt: intent.startsAt,
          idempotencyKey: `wa_${ctx.eventId}`,
        });
        return { status: "BOOKED", holdId: hold.id, reply: `Hold created ${hold.id}. Reply CONFIRM ${hold.id} within 10 minutes.` };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Booking failed";
        return { status: "FAILED", reply: `Could not complete: ${message}`, error: message };
      }
    }
    case "confirm": {
      try {
        const confirmed = await confirmHold(db, patient.id, intent.holdId);
        return { status: "CONFIRMED", holdId: confirmed.id, reply: `Appointment confirmed: ${confirmed.id}` };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Booking failed";
        return { status: "FAILED", reply: `Could not complete: ${message}`, error: message };
      }
    }
    default:
      return { status: "IGNORED", reply: waHelpText() };
  }
}

/** Messages per phone per 10 minutes before we pause replies. */
const WA_RATE_LIMIT = 20;

export async function processWhatsAppInbound(
  db: PrismaClient,
  payload: WhatsAppInboundPayload,
  now = new Date(),
) {
  const fromPhone = normalizeWaPhone(payload.fromPhone) ?? payload.fromPhone.trim();
  const event = await db.whatsAppInboundEvent.create({
    data: {
      fromPhone,
      body: payload.body.slice(0, 1000),
      providerSid: payload.providerSid,
      status: "RECEIVED",
    },
  });

  const limit = await takeRateLimitAsync(`wa-in:${fromPhone}`, WA_RATE_LIMIT, 10 * 60_000);
  if (!limit.allowed) {
    await db.whatsAppInboundEvent.update({ where: { id: event.id }, data: { status: "RATE_LIMITED" } });
    return {
      eventId: event.id,
      status: "RATE_LIMITED" as const,
      reply: "You have sent many messages. Please wait a few minutes and try again.",
    };
  }

  let outcome: Outcome;
  try {
    const [state, cities] = await Promise.all([
      previousState(db, fromPhone, event.id, now),
      knownCities(db).catch(() => [] as string[]),
    ]);
    const digit = /^\s*(\d{1,2})\s*$/.exec(payload.body);
    const intent: WaIntent =
      state?.kind === "await_cancel" && digit
        ? { kind: "cancel_pick", index: Number(digit[1]) }
        : parseWhatsAppIntent(payload.body, cities);
    outcome = await handleIntent(db, intent, { fromPhone, eventId: event.id, state, cities, now });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Something went wrong";
    outcome = { status: "FAILED", reply: "Sorry, something went wrong. Please try again in a moment.", error: message };
  }

  await db.whatsAppInboundEvent.update({
    where: { id: event.id },
    data: { status: outcome.status, holdId: outcome.holdId ?? null, error: outcome.error?.slice(0, 500) ?? null },
  });
  return { eventId: event.id, status: outcome.status, holdId: outcome.holdId, reply: outcome.reply };
}

export type WhatsAppMessageRow = {
  id: string;
  phone: string;
  body: string;
  intent: string;
  status: string;
  statusRaw: string;
  createdAt: string;
};

/** Admin: latest inbound WhatsApp messages, phone masked except the last 4 digits. */
export async function listRecentWhatsAppMessages(db: PrismaClient, limit = 50): Promise<WhatsAppMessageRow[]> {
  const rows = await db.whatsAppInboundEvent.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 200),
    select: { id: true, fromPhone: true, body: true, status: true, createdAt: true },
  });
  return rows.map((r) => {
    const intent = parseWhatsAppIntent(r.body);
    return {
      id: r.id,
      phone: maskPhone(r.fromPhone),
      body: r.body.length > 80 ? `${r.body.slice(0, 79)}…` : r.body,
      intent: WA_INTENT_LABEL[intent.kind],
      status: waStatusLabel(r.status),
      statusRaw: r.status.split(":")[0] ?? r.status,
      createdAt: r.createdAt.toISOString(),
    };
  });
}
