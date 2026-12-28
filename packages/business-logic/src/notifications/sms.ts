import { getSmsBrand } from "./sms-brand";
import { formatIstDateTime } from "../utils/date-format";
import type { PrismaClient } from "@docbook/database";
import type { NotifiableAppointment } from "./service";
import { getSmsProvider, type SmsProvider } from "./sms-provider";
import { channelEnabled } from "../engagement/inbox";
import { getMessageChannel } from "../settings/integration-keys";

const formatIst = formatIstDateTime;

function preferWhatsApp() {
  return getMessageChannel() === "whatsapp";
}

async function loadPhone(db: PrismaClient, userId: string) {
  // Respect the user's text-message choice and quiet hours.
  if (!(await channelEnabled(db, userId, "sms"))) return null;
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { phone: true },
  });
  return user?.phone?.trim() || null;
}

export async function smsAppointmentConfirmed(
  db: PrismaClient,
  appointment: NotifiableAppointment,
  provider: SmsProvider = getSmsProvider(),
): Promise<void> {
  try {
    const phone = await loadPhone(db, appointment.patientUserId);
    if (!phone) return;

    const doctor =
      appointment.doctor.displayName ?? appointment.doctor.slug;
    const channel = preferWhatsApp() ? "whatsapp" : "sms";
    const result = await provider.send({
      to: phone,
      channel,
      body: `${await getSmsBrand(db)}: appointment confirmed with ${doctor} on ${formatIst(appointment.startsAt)} IST.`,
    });

    await db.auditLog.create({
      data: {
        actorId: appointment.patientUserId,
        action: "notification.sms_appointment_confirmed",
        entityType: "appointment",
        entityId: appointment.id,
        metadata: {
          provider: result.provider,
          messageId: result.messageId,
          channel: result.channel,
        },
      },
    });
  } catch (err) {
    await db.auditLog
      .create({
        data: {
          actorId: appointment.patientUserId,
          action: "notification.sms_appointment_confirmed_failed",
          entityType: "appointment",
          entityId: appointment.id,
          metadata: {
            error: err instanceof Error ? err.message : "unknown",
          },
        },
      })
      .catch(() => undefined);
  }
}

export async function smsWaitlistSlotAvailable(
  db: PrismaClient,
  input: {
    waitlistId: string;
    patientUserId: string;
    doctor: { slug: string; displayName: string | null };
    startsAt: Date;
    bookUrl: string;
  },
  provider: SmsProvider = getSmsProvider(),
): Promise<void> {
  try {
    const phone = await loadPhone(db, input.patientUserId);
    if (!phone) return;

    const doctor = input.doctor.displayName ?? input.doctor.slug;
    const channel = preferWhatsApp() ? "whatsapp" : "sms";
    const result = await provider.send({
      to: phone,
      channel,
      body: `${await getSmsBrand(db)}: slot opened with ${doctor} on ${formatIst(input.startsAt)} IST. Book: ${input.bookUrl}`,
    });

    await db.auditLog.create({
      data: {
        actorId: input.patientUserId,
        action: "notification.sms_waitlist_slot_available",
        entityType: "appointment_waitlist",
        entityId: input.waitlistId,
        metadata: {
          provider: result.provider,
          messageId: result.messageId,
          channel: result.channel,
        },
      },
    });
  } catch (err) {
    await db.auditLog
      .create({
        data: {
          actorId: input.patientUserId,
          action: "notification.sms_waitlist_slot_available_failed",
          entityType: "appointment_waitlist",
          entityId: input.waitlistId,
          metadata: {
            error: err instanceof Error ? err.message : "unknown",
          },
        },
      })
      .catch(() => undefined);
  }
}

export async function smsAppointmentCancelled(
  db: PrismaClient,
  appointment: NotifiableAppointment,
  reason?: string | null,
  provider: SmsProvider = getSmsProvider(),
): Promise<void> {
  try {
    const phone = await loadPhone(db, appointment.patientUserId);
    if (!phone) return;

    const doctor =
      appointment.doctor.displayName ?? appointment.doctor.slug;
    const channel = preferWhatsApp() ? "whatsapp" : "sms";
    const result = await provider.send({
      to: phone,
      channel,
      body: reason?.trim()
        ? `${await getSmsBrand(db)}: appointment with ${doctor} cancelled — ${reason.trim()}`
        : `${await getSmsBrand(db)}: appointment with ${doctor} on ${formatIst(appointment.startsAt)} IST was cancelled.`,
    });

    await db.auditLog.create({
      data: {
        actorId: appointment.patientUserId,
        action: "notification.sms_appointment_cancelled",
        entityType: "appointment",
        entityId: appointment.id,
        metadata: {
          provider: result.provider,
          messageId: result.messageId,
          channel: result.channel,
        },
      },
    });
  } catch (err) {
    await db.auditLog
      .create({
        data: {
          actorId: appointment.patientUserId,
          action: "notification.sms_appointment_cancelled_failed",
          entityType: "appointment",
          entityId: appointment.id,
          metadata: {
            error: err instanceof Error ? err.message : "unknown",
          },
        },
      })
      .catch(() => undefined);
  }
}
