import { createHmac, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { createHold, confirmHold } from "../appointments/service";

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

async function resolvePatientByPhone(db: PrismaClient, phone: string) {
  const normalized = phone.replace(/\s+/g, "");
  const variants = [
    normalized,
    normalized.replace(/^\+/, ""),
    normalized.startsWith("+") ? normalized : `+${normalized}`,
  ];
  return db.user.findFirst({
    where: { phone: { in: variants } },
    select: { id: true, phone: true },
  });
}

export async function processWhatsAppInbound(
  db: PrismaClient,
  payload: WhatsAppInboundPayload,
) {
  const event = await db.whatsAppInboundEvent.create({
    data: {
      fromPhone: payload.fromPhone,
      body: payload.body,
      providerSid: payload.providerSid,
      status: "RECEIVED",
    },
  });

  const command = parseWhatsAppBookingCommand(payload.body);
  if (command.kind === "unknown") {
    await db.whatsAppInboundEvent.update({
      where: { id: event.id },
      data: {
        status: "IGNORED",
        error: "Unrecognized command. Use BOOK <slug> <iso> or CONFIRM <holdId>.",
      },
    });
    return {
      eventId: event.id,
      status: "IGNORED" as const,
      reply:
        "Docbook: send BOOK <doctor-slug> <ISO-time> or CONFIRM <hold-id>.",
    };
  }

  const patient = await resolvePatientByPhone(db, payload.fromPhone);
  if (!patient) {
    await db.whatsAppInboundEvent.update({
      where: { id: event.id },
      data: {
        status: "FAILED",
        error: "No patient account linked to this phone.",
      },
    });
    return {
      eventId: event.id,
      status: "FAILED" as const,
      reply: "No Docbook account found for this phone. Register in the app first.",
    };
  }

  try {
    if (command.kind === "book") {
      const hold = await createHold(db, patient.id, {
        doctorSlug: command.doctorSlug,
        startsAt: command.startsAt,
        idempotencyKey: `wa_${event.id}`,
      });
      await db.whatsAppInboundEvent.update({
        where: { id: event.id },
        data: { status: "BOOKED", holdId: hold.id },
      });
      return {
        eventId: event.id,
        status: "BOOKED" as const,
        holdId: hold.id,
        reply: `Hold created ${hold.id}. Reply CONFIRM ${hold.id} within 10 minutes.`,
      };
    }

    const confirmed = await confirmHold(db, patient.id, command.holdId);
    await db.whatsAppInboundEvent.update({
      where: { id: event.id },
      data: { status: "CONFIRMED", holdId: confirmed.id },
    });
    return {
      eventId: event.id,
      status: "CONFIRMED" as const,
      holdId: confirmed.id,
      reply: `Appointment confirmed: ${confirmed.id}`,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Booking failed";
    await db.whatsAppInboundEvent.update({
      where: { id: event.id },
      data: { status: "FAILED", error: message },
    });
    return {
      eventId: event.id,
      status: "FAILED" as const,
      reply: `Could not complete: ${message}`,
    };
  }
}
