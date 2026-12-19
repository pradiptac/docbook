import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "./inbox";
import { appLink } from "./whatsapp";

const DAY = 86_400_000;
/** Patient messages per visit; keeps this a follow-up question box, not a chat. */
export const PATIENT_MESSAGES_PER_VISIT = 5;
/** Unanswered patient messages in a row before they must wait for a reply. */
const MAX_UNANSWERED = 2;

/* ---------------- Doctor settings ---------------- */

export async function getMessageSettings(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: { messagesEnabled: true, messageWindowDays: true, messageHours: true },
  });
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return { enabled: d.messagesEnabled, windowDays: d.messageWindowDays, hours: d.messageHours };
}

export async function updateMessageSettings(
  db: PrismaClient,
  userId: string,
  input: { enabled?: boolean; windowDays?: number; hours?: string | null },
) {
  const data: { messagesEnabled?: boolean; messageWindowDays?: number; messageHours?: string | null } = {};
  if (typeof input.enabled === "boolean") data.messagesEnabled = input.enabled;
  if (input.windowDays != null) {
    const n = Math.round(Number(input.windowDays));
    if (!Number.isFinite(n) || n < 1 || n > 30) throw new AuthorizationError("VALIDATION_ERROR", "Choose 1 to 30 days.", 400);
    data.messageWindowDays = n;
  }
  if (input.hours !== undefined) data.messageHours = input.hours?.trim().slice(0, 120) || null;
  const res = await db.doctorProfile.updateMany({ where: { userId }, data });
  if (!res.count) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return getMessageSettings(db, userId);
}

/* ---------------- Threads ---------------- */

async function loadVisit(db: PrismaClient, userId: string, appointmentId: string) {
  const a = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: {
      id: true,
      status: true,
      startsAt: true,
      completedAt: true,
      patientUserId: true,
      patient: { select: { name: true } },
      familyMember: { select: { fullName: true } },
      doctor: {
        select: {
          userId: true,
          slug: true,
          displayName: true,
          messagesEnabled: true,
          messageWindowDays: true,
          messageHours: true,
          user: { select: { name: true } },
        },
      },
    },
  });
  if (!a) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  const role = a.patientUserId === userId ? "patient" : a.doctor.userId === userId ? "doctor" : null;
  if (!role) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  return { a, role: role as "patient" | "doctor" };
}

function windowEnd(a: { completedAt: Date | null; startsAt: Date }, days: number) {
  return new Date((a.completedAt ?? a.startsAt).getTime() + days * DAY);
}

export async function getVisitThread(db: PrismaClient, userId: string, appointmentId: string, now = new Date()) {
  const { a, role } = await loadVisit(db, userId, appointmentId);
  const messages = await db.visitMessage.findMany({
    where: { appointmentId: a.id },
    orderBy: { createdAt: "asc" },
    take: 100,
  });
  // Opening the thread reads the other side's messages.
  await db.visitMessage.updateMany({
    where: { appointmentId: a.id, fromDoctor: role === "patient", readAt: null },
    data: { readAt: now },
  });
  const ends = windowEnd(a, a.doctor.messageWindowDays);
  const fromPatient = messages.filter((m) => !m.fromDoctor).length;
  let unanswered = 0;
  for (let i = messages.length - 1; i >= 0 && !messages[i]!.fromDoctor; i--) unanswered += 1;

  let canWrite = false;
  let reason: string | null = null;
  if (role === "patient") {
    if (!a.doctor.messagesEnabled) reason = "off";
    else if (a.status !== "COMPLETED") reason = "not_completed";
    else if (now > ends) reason = "closed";
    else if (fromPatient >= PATIENT_MESSAGES_PER_VISIT) reason = "limit";
    else if (unanswered >= MAX_UNANSWERED) reason = "waiting";
    else canWrite = true;
  } else {
    // Doctors can answer for a week after the patient's window closes.
    canWrite = messages.length > 0 && now.getTime() <= ends.getTime() + 7 * DAY;
    if (!canWrite) reason = messages.length ? "closed" : "no_question";
  }
  return {
    appointmentId: a.id,
    role,
    doctorName: a.doctor.displayName?.trim() || a.doctor.user.name,
    patientName: a.familyMember?.fullName ?? a.patient.name,
    visitAt: a.startsAt.toISOString(),
    enabled: a.doctor.messagesEnabled,
    hours: a.doctor.messageHours,
    windowEndsAt: ends.toISOString(),
    canWrite,
    reason,
    remaining: Math.max(0, PATIENT_MESSAGES_PER_VISIT - fromPatient),
    messages: messages.map((m) => ({
      id: m.id,
      fromDoctor: m.fromDoctor,
      body: m.body,
      at: m.createdAt.toISOString(),
      read: Boolean(m.readAt),
    })),
  };
}

export async function postVisitMessage(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
  bodyIn: string,
  now = new Date(),
) {
  const body = bodyIn?.trim().slice(0, 1000);
  if (!body) throw new AuthorizationError("VALIDATION_ERROR", "Write a message first.", 400);
  const thread = await getVisitThread(db, userId, appointmentId, now);
  if (!thread.canWrite) {
    const msg: Record<string, string> = {
      off: "This doctor doesn't take messages.",
      not_completed: "You can write after your visit.",
      closed: "Messages for this visit are closed.",
      limit: "You've reached the message limit for this visit. Please book a follow-up.",
      waiting: "Please wait for the doctor to reply.",
      no_question: "There is no question to answer.",
    };
    throw new AuthorizationError("FORBIDDEN", msg[thread.reason ?? "closed"] ?? "You can't write here.", 403);
  }
  const fromDoctor = thread.role === "doctor";
  await db.visitMessage.create({ data: { appointmentId, senderUserId: userId, fromDoctor, body } });
  const { a } = await loadVisit(db, userId, appointmentId);
  if (fromDoctor) {
    await notifyUser(
      db,
      {
        userId: a.patientUserId,
        kind: "message",
        title: `${thread.doctorName} replied`,
        body: body.slice(0, 140),
        href: `/patient/visit/${appointmentId}#messages`,
      },
      { now, whatsapp: { template: "doctor_reply", params: [thread.doctorName, appLink(`/patient/visit/${appointmentId}`)] } },
    );
  } else {
    await notifyUser(
      db,
      {
        userId: a.doctor.userId,
        kind: "message",
        title: `Question from ${thread.patientName}`,
        body: body.slice(0, 140),
        href: `/doctor/messages?visit=${appointmentId}`,
      },
      { now },
    );
  }
  return getVisitThread(db, userId, appointmentId, now);
}

export async function listDoctorThreads(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({ where: { userId }, select: { id: true } });
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  const visits = await db.appointment.findMany({
    where: { doctorProfileId: d.id, messages: { some: {} } },
    select: {
      id: true,
      startsAt: true,
      patient: { select: { name: true } },
      familyMember: { select: { fullName: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, fromDoctor: true, createdAt: true } },
      _count: { select: { messages: { where: { fromDoctor: false, readAt: null } } } },
    },
    take: 200,
  });
  return visits
    .map((v) => ({
      appointmentId: v.id,
      patient: v.familyMember?.fullName ?? v.patient.name,
      visitAt: v.startsAt.toISOString(),
      last: v.messages[0]
        ? { body: v.messages[0].body.slice(0, 120), fromDoctor: v.messages[0].fromDoctor, at: v.messages[0].createdAt.toISOString() }
        : null,
      unread: v._count.messages,
    }))
    .sort((x, y) => (y.last?.at ?? "").localeCompare(x.last?.at ?? ""));
}
