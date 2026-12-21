import type { PrismaClient } from "@docbook/database";
import { getSmsProvider } from "./sms-provider";
import { getNotificationTemplate } from "../cms/service";
import { hasFeature } from "../subscriptions/service";
import { channelEnabled } from "../engagement/inbox";
import { visitActionLink } from "../appointments/confirmation";

function formatIst(d: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

function preferWhatsApp() {
  return process.env.SMS_CHANNEL?.trim().toLowerCase() === "whatsapp";
}

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "").replace(/\/$/, "");
}

/**
 * Fill {{var}} placeholders. When a `link` var is given and the template has
 * no {{link}}, the link is appended so older templates still carry it.
 */
export function fillReminderTemplate(template: string, vars: Record<string, string>): string {
  const hasLink = template.includes("{{link}}");
  let body = template;
  for (const [k, v] of Object.entries(vars)) {
    body = body.replaceAll(`{{${k}}}`, v);
  }
  if (vars.link && !hasLink) body = `${body.trimEnd()} Confirm or cancel: ${vars.link}`;
  return body;
}

async function resolveReminderBody(
  db: PrismaClient,
  key: string,
  vars: Record<string, string>,
) {
  const tpl = await getNotificationTemplate(db, key, "SMS");
  let body =
    tpl?.bodyText ||
    `Docbook reminder: appointment with {{doctorName}} on {{when}} IST.`;
  body = fillReminderTemplate(body, vars);
  return { body, dltTemplateId: tpl?.dltTemplateId ?? null, dltHeader: tpl?.dltHeader ?? null };
}

/**
 * Send due 24h / 2h reminders for confirmed appointments.
 * Call from a cron/worker sweep.
 */
export async function sendDueAppointmentReminders(
  db: PrismaClient,
  now = new Date(),
): Promise<{ sent24h: number; sent2h: number }> {
  const in26h = new Date(now.getTime() + 26 * 60 * 60 * 1000);
  const in22h = new Date(now.getTime() + 22 * 60 * 60 * 1000);
  const in3h = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const in1h = new Date(now.getTime() + 1 * 60 * 60 * 1000);

  const provider = getSmsProvider();
  const channel = preferWhatsApp() ? "whatsapp" : "sms";
  let sent24h = 0;
  let sent2h = 0;

  // Visits that will never get this reminder (no phone, opted out, no plan)
  // are marked handled, so they don't fill every batch and starve the rest.
  let skipped: string[] = [];
  const due24 = await db.appointment.findMany({
    where: {
      status: "CONFIRMED",
      reminder24hSentAt: null,
      startsAt: { gte: in22h, lte: in26h },
    },
    include: {
      doctor: { select: { id: true, displayName: true, slug: true, userId: true } },
      patient: { select: { id: true, phone: true } },
      clinicBranch: { select: { clinicId: true } },
    },
    orderBy: { startsAt: "asc" },
    take: 100,
  });

  for (const appt of due24) {
    const phone = appt.patient.phone?.trim();
    if (!phone) { skipped.push(appt.id); continue; }
    if (!(await channelEnabled(db, appt.patient.id, "sms", now))) { skipped.push(appt.id); continue; }

    const doctorOk = await hasFeature(
      db,
      { kind: "doctor", doctorProfileId: appt.doctor.id },
      "sms_reminders",
    );
    const clinicId = appt.clinicBranch?.clinicId;
    const clinicOk = clinicId
      ? await hasFeature(db, { kind: "clinic", clinicId }, "sms_reminders")
      : false;
    if (!doctorOk && !clinicOk) { skipped.push(appt.id); continue; }

    const { body } = await resolveReminderBody(db, "appointment_reminder_24h", {
      doctorName: appt.doctor.displayName ?? appt.doctor.slug,
      when: formatIst(appt.startsAt),
      // One-tap "I'll be there" / "Cancel this visit" page (no login needed).
      link: visitActionLink(appt, appUrl()),
    });

    try {
      const result = await provider.send({ to: phone, channel, body });
      await db.appointment.update({
        where: { id: appt.id },
        data: { reminder24hSentAt: now },
      });
      await db.auditLog.create({
        data: {
          actorId: appt.patient.id,
          action: "notification.sms_reminder_24h",
          entityType: "appointment",
          entityId: appt.id,
          metadata: { provider: result.provider, messageId: result.messageId },
        },
      });
      sent24h += 1;
    } catch {
      /* continue */
    }
  }

  if (skipped.length) {
    await db.appointment.updateMany({ where: { id: { in: skipped } }, data: { reminder24hSentAt: now } });
  }
  skipped = [];
  const due2 = await db.appointment.findMany({
    where: {
      status: "CONFIRMED",
      reminder2hSentAt: null,
      startsAt: { gte: in1h, lte: in3h },
    },
    include: {
      doctor: { select: { id: true, displayName: true, slug: true } },
      patient: { select: { id: true, phone: true } },
      clinicBranch: { select: { clinicId: true } },
    },
    orderBy: { startsAt: "asc" },
    take: 100,
  });

  for (const appt of due2) {
    const phone = appt.patient.phone?.trim();
    if (!phone) { skipped.push(appt.id); continue; }
    if (!(await channelEnabled(db, appt.patient.id, "sms", now))) { skipped.push(appt.id); continue; }
    const doctorOk = await hasFeature(
      db,
      { kind: "doctor", doctorProfileId: appt.doctor.id },
      "sms_reminders",
    );
    const clinicId = appt.clinicBranch?.clinicId;
    const clinicOk = clinicId
      ? await hasFeature(db, { kind: "clinic", clinicId }, "sms_reminders")
      : false;
    if (!doctorOk && !clinicOk) { skipped.push(appt.id); continue; }

    const { body } = await resolveReminderBody(db, "appointment_reminder_2h", {
      doctorName: appt.doctor.displayName ?? appt.doctor.slug,
      when: formatIst(appt.startsAt),
    });

    try {
      const result = await provider.send({ to: phone, channel, body });
      await db.appointment.update({
        where: { id: appt.id },
        data: { reminder2hSentAt: now },
      });
      await db.auditLog.create({
        data: {
          actorId: appt.patient.id,
          action: "notification.sms_reminder_2h",
          entityType: "appointment",
          entityId: appt.id,
          metadata: { provider: result.provider, messageId: result.messageId },
        },
      });
      sent2h += 1;
    } catch {
      /* continue */
    }
  }

  if (skipped.length) {
    await db.appointment.updateMany({ where: { id: { in: skipped } }, data: { reminder2hSentAt: now } });
  }
  return { sent24h, sent2h };
}
