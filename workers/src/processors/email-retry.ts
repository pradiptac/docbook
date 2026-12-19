import type { Job } from "bullmq";
import { prisma } from "@docbook/database";
import {
  notifyAppointmentCancelled,
  notifyAppointmentConfirmed,
} from "@docbook/business-logic";
import type { EmailRetryJob } from "@docbook/queue";

const appointmentInclude = {
  doctor: {
    select: {
      id: true,
      slug: true,
      displayName: true,
      consultationFeePaise: true,
    },
  },
  practiceLocation: {
    select: {
      id: true,
      name: true,
      city: true,
      state: true,
      timezone: true,
    },
  },
  clinicBranch: {
    select: { id: true, name: true, city: true, state: true, slug: true },
  },
} as const;

export async function processEmailRetryJob(job: Job<EmailRetryJob>) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: job.data.appointmentId },
    include: appointmentInclude,
  });
  if (!appointment) {
    return { skipped: true, reason: "not_found" as const };
  }

  // The visit changed since the job was queued: don't send a stale message.
  if (job.data.kind === "confirmed" && appointment.status !== "CONFIRMED") {
    return { skipped: true, reason: "status_changed" as const };
  }
  if (job.data.kind === "cancelled" && appointment.status !== "CANCELLED") {
    return { skipped: true, reason: "status_changed" as const };
  }

  if (job.data.kind === "confirmed") {
    await notifyAppointmentConfirmed(prisma, appointment, undefined, {
      enqueueRetryOnFailure: false,
    });
    return { kind: "confirmed" as const, appointmentId: appointment.id };
  }

  await notifyAppointmentCancelled(
    prisma,
    appointment,
    job.data.reason,
    undefined,
    { enqueueRetryOnFailure: false },
  );
  return { kind: "cancelled" as const, appointmentId: appointment.id };
}
