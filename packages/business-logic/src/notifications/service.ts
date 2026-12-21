import type { PrismaClient } from "@docbook/database";
import { enqueueEmailRetry } from "@docbook/queue";
import {
  type EmailProvider,
  getEmailProvider,
} from "./provider";
import {
  pushAppointmentCancelled,
  pushAppointmentConfirmed,
  pushWaitlistSlotAvailable,
} from "./push";
import { resolveEmailTemplate } from "./resolve-template";
import { addInboxItem } from "../engagement/inbox";
import { closeFollowUpsForBooking } from "../engagement/follow-ups";
import {
  smsAppointmentCancelled,
  smsAppointmentConfirmed,
  smsWaitlistSlotAvailable,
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
  /** HOME_VISIT visits say so instead of naming the clinic. */
  modality?: string | null;
  visitPincode?: string | null;
};

export type NotifyOptions = {
  /** When false, failures are audited only (worker retries use this). Default true. */
  enqueueRetryOnFailure?: boolean;
};

function locationLabel(appointment: NotifiableAppointment): string | null {
  if (appointment.modality === "HOME_VISIT") {
    return appointment.visitPincode ? `Home visit at your address (PIN ${appointment.visitPincode})` : "Home visit at your address";
  }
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

/** Inbox items for patient + doctor and follow-up bookkeeping. Never throws. */
async function appointmentInbox(
  db: PrismaClient,
  appointment: NotifiableAppointment,
  kind: "confirmed" | "cancelled",
  reason?: string | null,
) {
  try {
    const doctor = await db.doctorProfile.findUnique({
      where: { slug: appointment.doctor.slug },
      select: { id: true, userId: true },
    });
    const patient = await db.user.findUnique({
      where: { id: appointment.patientUserId },
      select: { name: true },
    });
    const doctorName = appointment.doctor.displayName ?? appointment.doctor.slug;
    const when = formatIst(appointment.startsAt);
    if (kind === "confirmed") {
      await addInboxItem(db, {
        userId: appointment.patientUserId,
        kind: "appointment",
        title: `Booked with ${doctorName}`,
        body: `${when} IST${locationLabel(appointment) ? ` · ${locationLabel(appointment)}` : ""}`,
        href: "/patient/appointments",
      });
      if (doctor && doctor.userId !== appointment.patientUserId) {
        await addInboxItem(db, {
          userId: doctor.userId,
          kind: "appointment",
          title: `New booking: ${patient?.name ?? "Patient"}`,
          body: `${when} IST`,
          href: "/doctor/appointments",
        });
      }
      if (doctor) {
        await closeFollowUpsForBooking(db, {
          id: appointment.id,
          patientUserId: appointment.patientUserId,
          doctorProfileId: doctor.id,
        });
      }
    } else {
      await addInboxItem(db, {
        userId: appointment.patientUserId,
        kind: "appointment",
        title: `Visit with ${doctorName} cancelled`,
        body: `${when} IST${reason?.trim() ? ` · ${reason.trim()}` : ""}`,
        href: "/patient/appointments",
      });
      if (doctor && doctor.userId !== appointment.patientUserId) {
        await addInboxItem(db, {
          userId: doctor.userId,
          kind: "appointment",
          title: `Cancelled: ${patient?.name ?? "Patient"}`,
          body: `${when} IST`,
          href: "/doctor/appointments",
        });
      }
    }
  } catch {
    /* inbox is best effort */
  }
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
  if (enqueueRetryOnFailure) await appointmentInbox(db, appointment, "confirmed");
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
    // Push and SMS are best effort: their failure must not resend the email.
    await pushAppointmentConfirmed(db, appointment).catch(() => undefined);
    await smsAppointmentConfirmed(db, appointment).catch(() => undefined);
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
    // Inside the retry worker: fail the job so the queue's backoff retries it.
    if (!enqueueRetryOnFailure) throw err;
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
  if (enqueueRetryOnFailure) await appointmentInbox(db, appointment, "cancelled", reason);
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
    await pushAppointmentCancelled(db, appointment, reason).catch(() => undefined);
    await smsAppointmentCancelled(db, appointment, reason).catch(() => undefined);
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
    // Inside the retry worker: fail the job so the queue's backoff retries it.
    if (!enqueueRetryOnFailure) throw err;
  }
}

/** Build /book deep-link with prefilled slot for waitlist one-tap book. */
export function buildWaitlistBookPath(input: {
  doctorSlug: string;
  startsAt: Date;
  practiceLocationId?: string | null;
  associationId?: string | null;
  modality?: string | null;
  waitlistId: string;
}) {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(input.startsAt);
  const params = new URLSearchParams({
    date,
    startsAt: input.startsAt.toISOString(),
    from: "waitlist",
    waitlistId: input.waitlistId,
  });
  if (input.associationId) {
    params.set("associationId", input.associationId);
  } else if (input.practiceLocationId) {
    params.set("locationId", input.practiceLocationId);
  }
  if (input.modality === "TELEMEDICINE") {
    params.set("modality", "TELEMEDICINE");
  }
  return `/book/${encodeURIComponent(input.doctorSlug)}?${params.toString()}`;
}

/** Notify a waitlist subscriber that a slot opened (email + SMS + push). */
export async function notifyWaitlistSlotAvailable(
  db: PrismaClient,
  input: {
    patientUserId: string;
    doctor: { slug: string; displayName: string | null };
    startsAt: Date;
    waitlistId: string;
    practiceLocationId?: string | null;
    associationId?: string | null;
    modality?: string | null;
  },
  provider: EmailProvider = getEmailProvider(),
): Promise<void> {
  try {
    const patient = await loadPatient(db, input.patientUserId);
    if (!patient) return;
    const doctorName = input.doctor.displayName ?? input.doctor.slug;
    const bookPath = buildWaitlistBookPath({
      doctorSlug: input.doctor.slug,
      startsAt: input.startsAt,
      practiceLocationId: input.practiceLocationId,
      associationId: input.associationId,
      modality: input.modality,
      waitlistId: input.waitlistId,
    });
    const bookUrl = `${appUrl()}${bookPath}`;
    const subject = `A slot opened with ${doctorName}`;
    const text = `Hi ${patient.name || "there"},\n\nA previously held time at ${formatIst(input.startsAt)} IST with ${doctorName} is now available. Book now (one tap): ${bookUrl}\n`;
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
          bookPath,
        },
      },
    });
    await smsWaitlistSlotAvailable(db, {
      waitlistId: input.waitlistId,
      patientUserId: input.patientUserId,
      doctor: input.doctor,
      startsAt: input.startsAt,
      bookUrl,
    });
    await pushWaitlistSlotAvailable(db, {
      waitlistId: input.waitlistId,
      patientUserId: input.patientUserId,
      doctor: input.doctor,
      startsAt: input.startsAt,
      bookPath,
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
