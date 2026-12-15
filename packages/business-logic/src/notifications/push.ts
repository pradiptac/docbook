import type { PrismaClient } from "@docbook/database";
import { listUserDeviceTokens } from "../devices/service";
import type { NotifiableAppointment } from "./service";
import { getPushProvider, type PushProvider } from "./push-provider";

function formatIst(d: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export async function pushAppointmentConfirmed(
  db: PrismaClient,
  appointment: NotifiableAppointment,
  provider: PushProvider = getPushProvider(),
): Promise<void> {
  try {
    const devices = await listUserDeviceTokens(db, appointment.patientUserId);
    if (devices.length === 0) return;

    const doctor =
      appointment.doctor.displayName ?? appointment.doctor.slug;
    const results = await provider.send(
      devices.map((d) => ({
        to: d.token,
        title: "Appointment confirmed",
        body: `${doctor} · ${formatIst(appointment.startsAt)} IST`,
        data: {
          type: "appointment_confirmed",
          appointmentId: appointment.id,
        },
      })),
    );

    await db.auditLog.create({
      data: {
        actorId: appointment.patientUserId,
        action: "notification.push_appointment_confirmed",
        entityType: "appointment",
        entityId: appointment.id,
        metadata: {
          provider: results[0]?.provider ?? provider.name,
          deviceCount: devices.length,
          ticketIds: results.map((r) => r.ticketId),
        },
      },
    });
  } catch (err) {
    await db.auditLog
      .create({
        data: {
          actorId: appointment.patientUserId,
          action: "notification.push_appointment_confirmed_failed",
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

export async function pushAppointmentCancelled(
  db: PrismaClient,
  appointment: NotifiableAppointment,
  reason?: string | null,
  provider: PushProvider = getPushProvider(),
): Promise<void> {
  try {
    const devices = await listUserDeviceTokens(db, appointment.patientUserId);
    if (devices.length === 0) return;

    const doctor =
      appointment.doctor.displayName ?? appointment.doctor.slug;
    const results = await provider.send(
      devices.map((d) => ({
        to: d.token,
        title: "Appointment cancelled",
        body: reason?.trim()
          ? `${doctor} · ${reason.trim()}`
          : `${doctor} · ${formatIst(appointment.startsAt)} IST`,
        data: {
          type: "appointment_cancelled",
          appointmentId: appointment.id,
        },
      })),
    );

    await db.auditLog.create({
      data: {
        actorId: appointment.patientUserId,
        action: "notification.push_appointment_cancelled",
        entityType: "appointment",
        entityId: appointment.id,
        metadata: {
          provider: results[0]?.provider ?? provider.name,
          deviceCount: devices.length,
          ticketIds: results.map((r) => r.ticketId),
        },
      },
    });
  } catch (err) {
    await db.auditLog
      .create({
        data: {
          actorId: appointment.patientUserId,
          action: "notification.push_appointment_cancelled_failed",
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
