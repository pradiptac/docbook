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
import {
  appointmentCancelledEmail,
  appointmentConfirmedEmail,
} from "./templates";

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

    const content = appointmentConfirmedEmail({
      patientName: patient.name || "there",
      doctorName: appointment.doctor.displayName ?? appointment.doctor.slug,
      startsAt: appointment.startsAt,
      locationLabel: locationLabel(appointment),
      appUrl: appUrl(),
    });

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

    const content = appointmentCancelledEmail({
      patientName: patient.name || "there",
      doctorName: appointment.doctor.displayName ?? appointment.doctor.slug,
      startsAt: appointment.startsAt,
      locationLabel: locationLabel(appointment),
      reason,
      appUrl: appUrl(),
    });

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
