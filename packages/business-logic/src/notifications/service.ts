import type { PrismaClient } from "@docbook/database";
import { enqueueEmailRetry } from "@docbook/queue";
import {
  type EmailProvider,
  getEmailProvider,
} from "./provider";
import {
  pushAppointmentCancelled,
  pushAppointmentConfirmed,
} from "./push";
import { resolveEmailTemplate } from "./resolve-template";
import {
  smsAppointmentCancelled,
  smsAppointmentConfirmed,
} from "./sms";
import {
  appointmentCancelledEmail,
  appointmentConfirmedEmail,
} from "./templates";

function formatIst(d: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

/** Narrow appointment shape for email copy — avoids circular import with appointments/service. */
export type NotifiableAppointment = {
  id: string;
  patientUserId: string;
  startsAt: Date;
  doctor: {
    slug: string;
    displayName: string | null;
  };
  practiceLocation?: {
    name: string;
    city: string;
  } | null;
  clinicBranch?: {
    name: string;
    city: string;
  } | null;
};

export type NotifyOptions = {
  /** When false, failures are audited only (worker retries use this). Default true. */
  enqueueRetryOnFailure?: boolean;
};

function locationLabel(appointment: NotifiableAppointment): string | null {
  if (appointment.practiceLocation) {
    const loc = appointment.practiceLocation;
    return `${loc.name}, ${loc.city}`;
  }
  if (appointment.clinicBranch) {
    const b = appointment.clinicBranch;
    return `${b.name}, ${b.city}`;
  }
  return null;
}

function appUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    "http://localhost:3000"
  );
}

async function loadPatient(
  db: PrismaClient,
  patientUserId: string,
): Promise<{ email: string; name: string } | null> {
  const user = await db.user.findUnique({
    where: { id: patientUserId },
    select: { email: true, name: true },
  });
  if (!user?.email) return null;
  return user;
}

async function auditFailure(
  db: PrismaClient,
  appointment: NotifiableAppointment,
  action: string,
  err: unknown,
  queued: boolean,
) {
  await db.auditLog
    .create({
      data: {
        actorId: appointment.patientUserId,
        action,
        entityType: "appointment",
        entityId: appointment.id,
        metadata: {
          error: err instanceof Error ? err.message : "unknown",
          channel: "email",
          retryQueued: queued,
        },
      },
    })
    .catch(() => {
      /* swallow secondary audit failure */
    });
}

/**
 * Fire-and-forget safe: never throws to callers. Failures are written to audit_log
 * and optionally enqueued for BullMQ retry when REDIS_URL is set.
 */
export async function notifyAppointmentConfirmed(
  db: PrismaClient,
  appointment: NotifiableAppointment,
  provider: EmailProvider = getEmailProvider(),
  options: NotifyOptions = {},
): Promise<void> {
  const enqueueRetryOnFailure = options.enqueueRetryOnFailure !== false;
  try {
    const patient = await loadPatient(db, appointment.patientUserId);
    if (!patient) return;

    const doctorName =
      appointment.doctor.displayName ?? appointment.doctor.slug;
    const fallback = appointmentConfirmedEmail({
      patientName: patient.name || "there",
      doctorName,
      startsAt: appointment.startsAt,
      locationLabel: locationLabel(appointment),
      appUrl: appUrl(),
    });
    const content = await resolveEmailTemplate(
      db,
      "appointment_confirmed",
      {
        patientName: patient.name || "there",
        doctorName,
        when: formatIst(appointment.startsAt),
        where: locationLabel(appointment) || "As listed on Docbook",
        appUrl: appUrl(),
      },
      fallback,
    );

    const result = await provider.send({
      to: patient.email,
      subject: content.subject,
      text: content.text,
      html: content.html,
    });

    await db.auditLog.create({
      data: {
        actorId: appointment.patientUserId,
        action: "notification.appointment_confirmed",
        entityType: "appointment",
        entityId: appointment.id,
        metadata: {
          provider: result.provider,
          messageId: result.messageId,
          channel: "email",
        },
      },
    });
    await pushAppointmentConfirmed(db, appointment);
    await smsAppointmentConfirmed(db, appointment);
  } catch (err) {
    let queued = false;
    if (enqueueRetryOnFailure) {
      queued = await enqueueEmailRetry({
        kind: "confirmed",
        appointmentId: appointment.id,
      }).catch(() => false);
    }
    await auditFailure(
      db,
      appointment,
      "notification.appointment_confirmed_failed",
      err,
      queued,
    );
  }
}

export async function notifyAppointmentCancelled(
  db: PrismaClient,
  appointment: NotifiableAppointment,
  reason?: string | null,
  provider: EmailProvider = getEmailProvider(),
  options: NotifyOptions = {},
): Promise<void> {
  const enqueueRetryOnFailure = options.enqueueRetryOnFailure !== false;
  try {
    const patient = await loadPatient(db, appointment.patientUserId);
    if (!patient) return;

    const doctorName =
      appointment.doctor.displayName ?? appointment.doctor.slug;
    const fallback = appointmentCancelledEmail({
      patientName: patient.name || "there",
      doctorName,
      startsAt: appointment.startsAt,
      locationLabel: locationLabel(appointment),
      reason,
      appUrl: appUrl(),
    });
    const content = await resolveEmailTemplate(
      db,
      "appointment_cancelled",
      {
        patientName: patient.name || "there",
        doctorName,
        when: formatIst(appointment.startsAt),
        reason: reason?.trim() || "",
        appUrl: appUrl(),
      },
      fallback,
    );

    const result = await provider.send({
      to: patient.email,
      subject: content.subject,
      text: content.text,
      html: content.html,
    });

    await db.auditLog.create({
      data: {
        actorId: appointment.patientUserId,
        action: "notification.appointment_cancelled",
        entityType: "appointment",
        entityId: appointment.id,
        metadata: {
          provider: result.provider,
          messageId: result.messageId,
          channel: "email",
        },
      },
    });
    await pushAppointmentCancelled(db, appointment, reason);
    await smsAppointmentCancelled(db, appointment, reason);
  } catch (err) {
    let queued = false;
    if (enqueueRetryOnFailure) {
      queued = await enqueueEmailRetry({
        kind: "cancelled",
        appointmentId: appointment.id,
        reason,
      }).catch(() => false);
    }
    await auditFailure(
      db,
      appointment,
      "notification.appointment_cancelled_failed",
      err,
      queued,
    );
  }
}

/** Notify a waitlist subscriber that a slot opened (email + push). */
export async function notifyWaitlistSlotAvailable(
  db: PrismaClient,
  input: {
    patientUserId: string;
    doctor: { slug: string; displayName: string | null };
    startsAt: Date;
    waitlistId: string;
  },
  provider: EmailProvider = getEmailProvider(),
): Promise<void> {
  try {
    const patient = await loadPatient(db, input.patientUserId);
    if (!patient) return;
    const doctorName = input.doctor.displayName ?? input.doctor.slug;
    const bookUrl = `${appUrl()}/book/${encodeURIComponent(input.doctor.slug)}`;
    const subject = `A slot opened with ${doctorName}`;
    const text = `Hi ${patient.name || "there"},\n\nA previously held time near ${formatIst(input.startsAt)} IST with ${doctorName} is now available. Book soon: ${bookUrl}\n`;
    const result = await provider.send({
      to: patient.email,
      subject,
      text,
      html: `<p>${text.replace(/\n/g, "<br/>")}</p>`,
    });
    await db.auditLog.create({
      data: {
        actorId: input.patientUserId,
        action: "notification.waitlist_slot_available",
        entityType: "appointment_waitlist",
        entityId: input.waitlistId,
        metadata: {
          provider: result.provider,
          messageId: result.messageId,
          doctorSlug: input.doctor.slug,
        },
      },
    });
    await pushAppointmentConfirmed(db, {
      id: input.waitlistId,
      patientUserId: input.patientUserId,
      startsAt: input.startsAt,
      doctor: input.doctor,
    });
  } catch (err) {
    await db.auditLog
      .create({
        data: {
          actorId: input.patientUserId,
          action: "notification.waitlist_slot_available_failed",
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
