import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getEmailProvider, type EmailProvider } from "../notifications/provider";

/**
 * A doctor's PA or assistant (D-120). The doctor invites them by email; once
 * they accept, they work this doctor's day queue, bookings and schedule from
 * the doctor portal. Every action is recorded under the assistant's own id.
 */

export const ASSISTANT_PERMISSIONS = ["queue", "booking", "schedule", "patients", "intake"] as const;
export type AssistantPermission = (typeof ASSISTANT_PERMISSIONS)[number];

export const ASSISTANT_PERMISSION_LABEL: Record<AssistantPermission, { label: string; hint: string }> = {
  queue: { label: "Day queue", hint: "Check patients in, call the next one, mark no-shows, add walk-ins" },
  booking: { label: "Book for patients", hint: "Book a visit on a patient's behalf" },
  schedule: { label: "Schedule", hint: "Block days off, take a break, see the week ahead" },
  patients: { label: "Patient list", hint: "See who has booked and their visit dates (no clinical notes)" },
  intake: {
    label: "Vitals and complaints",
    hint: "Record vitals and the reason for the visit before you see the patient. Only you diagnose and sign.",
  },
};

const INVITE_DAYS = 7;
const MAX_ASSISTANTS = 10;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function cleanPermissions(input: readonly string[] | undefined): AssistantPermission[] {
  const set = new Set((input ?? []).filter((p): p is AssistantPermission => (ASSISTANT_PERMISSIONS as readonly string[]).includes(p)));
  return ASSISTANT_PERMISSIONS.filter((p) => set.has(p));
}

async function ownDoctor(db: PrismaClient, doctorUserId: string) {
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true, slug: true, displayName: true, user: { select: { name: true, email: true } } },
  });
  if (!doctor) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return doctor;
}

const doctorNameOf = (d: { displayName: string | null; user: { name: string } }) => d.displayName?.trim() || d.user.name;

export async function inviteDoctorAssistant(
  db: PrismaClient,
  doctorUserId: string,
  input: { email: string; name?: string | null; permissions?: readonly string[] },
  options: { appUrl: string; email?: EmailProvider },
) {
  const doctor = await ownDoctor(db, doctorUserId);
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Enter a valid email address.", 400);
  }
  if (email === doctor.user.email.toLowerCase()) {
    throw new AuthorizationError("VALIDATION_ERROR", "Invite your assistant's own email, not yours.", 400);
  }
  const permissions = cleanPermissions(input.permissions);
  if (!permissions.length) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose at least one thing your assistant can do.", 400);
  }
  const [count, member, pending] = await Promise.all([
    db.doctorAssistant.count({ where: { doctorProfileId: doctor.id } }),
    db.doctorAssistant.findFirst({ where: { doctorProfileId: doctor.id, user: { email: { equals: email, mode: "insensitive" } } } }),
    db.doctorAssistantInvitation.findFirst({ where: { doctorProfileId: doctor.id, email, status: "PENDING" } }),
  ]);
  if (member) throw new AuthorizationError("ALREADY_ASSISTANT", "This person is already your assistant.", 409);
  if (count >= MAX_ASSISTANTS) {
    throw new AuthorizationError("LIMIT_REACHED", `You can have up to ${MAX_ASSISTANTS} assistants.`, 409);
  }
  // Inviting the same email again replaces the old link.
  if (pending) {
    await db.doctorAssistantInvitation.update({
      where: { id: pending.id },
      data: { status: "REVOKED", inviteTokenHash: `revoked_${pending.id}` },
    });
  }

  const token = randomBytes(24).toString("hex");
  const name = input.name?.trim().slice(0, 80) || null;
  const row = await db.$transaction(async (tx) => {
    const created = await tx.doctorAssistantInvitation.create({
      data: {
        doctorProfileId: doctor.id,
        email,
        name,
        permissions,
        inviteTokenHash: hashToken(token),
        invitedByUserId: doctorUserId,
        expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: doctorUserId,
        action: "doctor.assistant_invited",
        entityType: "doctor_assistant_invitation",
        entityId: created.id,
        metadata: { email, permissions, doctorProfileId: doctor.id },
      },
    });
    return created;
  });

  const inviteUrl = `${options.appUrl.replace(/\/$/, "")}/invite/assistant/${token}`;
  const doctorName = doctorNameOf(doctor);
  const sent = await (options.email ?? getEmailProvider())
    .send({
      to: email,
      subject: `${doctorName} invited you to Docbook as their assistant`,
      text: [
        `Hello${name ? ` ${name}` : ""},`,
        "",
        `${doctorName} has invited you to help run their practice on Docbook.`,
        `You will be able to: ${permissions.map((p) => ASSISTANT_PERMISSION_LABEL[p].label.toLowerCase()).join(", ")}.`,
        "",
        `Accept the invitation: ${inviteUrl}`,
        "",
        `This link works for ${INVITE_DAYS} days. If you did not expect it, you can ignore this email.`,
      ].join("\n"),
    })
    .then(() => true)
    .catch(() => false);

  return {
    invitation: {
      id: row.id,
      email: row.email,
      name: row.name,
      permissions,
      status: row.status,
      expiresAt: row.expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    },
    /** Shown once, so the doctor can also share the link on WhatsApp. */
    inviteUrl,
    emailSent: sent,
  };
}

export async function listDoctorAssistants(db: PrismaClient, doctorUserId: string) {
  const doctor = await ownDoctor(db, doctorUserId);
  const [members, invites] = await Promise.all([
    db.doctorAssistant.findMany({
      where: { doctorProfileId: doctor.id },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { name: true, email: true, phone: true } } },
    }),
    db.doctorAssistantInvitation.findMany({
      where: { doctorProfileId: doctor.id, status: "PENDING" },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const now = Date.now();
  return {
    assistants: members.map((m) => ({
      id: m.id,
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      phone: m.user.phone,
      permissions: cleanPermissions(m.permissions),
      since: m.createdAt.toISOString(),
    })),
    invitations: invites.map((i) => ({
      id: i.id,
      email: i.email,
      name: i.name,
      permissions: cleanPermissions(i.permissions),
      expiresAt: i.expiresAt.toISOString(),
      expired: i.expiresAt.getTime() < now,
      createdAt: i.createdAt.toISOString(),
    })),
  };
}

export async function revokeDoctorAssistantInvitation(db: PrismaClient, doctorUserId: string, invitationId: string) {
  const doctor = await ownDoctor(db, doctorUserId);
  const res = await db.doctorAssistantInvitation.updateMany({
    where: { id: invitationId, doctorProfileId: doctor.id, status: "PENDING" },
    data: { status: "REVOKED", inviteTokenHash: `revoked_${invitationId}` },
  });
  if (!res.count) throw new AuthorizationError("NOT_FOUND", "Invitation not found.", 404);
  return { ok: true as const };
}

export async function updateDoctorAssistant(
  db: PrismaClient,
  doctorUserId: string,
  assistantId: string,
  input: { permissions: readonly string[] },
) {
  const doctor = await ownDoctor(db, doctorUserId);
  const permissions = cleanPermissions(input.permissions);
  if (!permissions.length) {
    throw new AuthorizationError("VALIDATION_ERROR", "Keep at least one permission, or remove the assistant.", 400);
  }
  const res = await db.doctorAssistant.updateMany({
    where: { id: assistantId, doctorProfileId: doctor.id },
    data: { permissions },
  });
  if (!res.count) throw new AuthorizationError("NOT_FOUND", "Assistant not found.", 404);
  return { ok: true as const, permissions };
}

export async function removeDoctorAssistant(db: PrismaClient, doctorUserId: string, assistantId: string) {
  const doctor = await ownDoctor(db, doctorUserId);
  const row = await db.doctorAssistant.findFirst({ where: { id: assistantId, doctorProfileId: doctor.id } });
  if (!row) throw new AuthorizationError("NOT_FOUND", "Assistant not found.", 404);
  await db.$transaction(async (tx) => {
    await tx.doctorAssistant.delete({ where: { id: row.id } });
    const others = await tx.doctorAssistant.count({ where: { userId: row.userId } });
    if (!others) await tx.userRole.deleteMany({ where: { userId: row.userId, role: "DOCTOR_ASSISTANT" } });
    await tx.auditLog.create({
      data: {
        actorId: doctorUserId,
        action: "doctor.assistant_removed",
        entityType: "doctor_assistant",
        entityId: row.id,
        metadata: { assistantUserId: row.userId, doctorProfileId: doctor.id },
      },
    });
  });
  return { ok: true as const };
}

/** What the invite page shows before the person signs in. */
export async function previewDoctorAssistantInvitation(db: PrismaClient, token: string) {
  const invite = await db.doctorAssistantInvitation.findUnique({
    where: { inviteTokenHash: hashToken(token) },
    include: { doctor: { select: { slug: true, displayName: true, user: { select: { name: true } } } } },
  });
  if (!invite) return null;
  const expired = invite.status === "PENDING" && invite.expiresAt.getTime() < Date.now();
  return {
    status: expired ? ("EXPIRED" as const) : invite.status,
    email: invite.email,
    name: invite.name,
    permissions: cleanPermissions(invite.permissions),
    doctorName: doctorNameOf(invite.doctor),
    doctorSlug: invite.doctor.slug,
  };
}

export async function acceptDoctorAssistantInvitation(
  db: PrismaClient,
  userId: string,
  userEmail: string,
  token: string,
) {
  const invite = await db.doctorAssistantInvitation.findUnique({ where: { inviteTokenHash: hashToken(token) } });
  if (!invite || invite.status !== "PENDING") {
    throw new AuthorizationError("INVITE_INVALID", "This invitation is no longer valid.", 404);
  }
  if (invite.expiresAt.getTime() < Date.now()) {
    await db.doctorAssistantInvitation.update({ where: { id: invite.id }, data: { status: "EXPIRED" } });
    throw new AuthorizationError("INVITE_EXPIRED", "This invitation has expired. Ask the doctor to send a new one.", 410);
  }
  if (invite.email.toLowerCase() !== userEmail.trim().toLowerCase()) {
    throw new AuthorizationError("INVITE_EMAIL_MISMATCH", `Sign in with ${invite.email} to accept.`, 403);
  }
  const doctor = await db.doctorProfile.findUnique({ where: { id: invite.doctorProfileId }, select: { userId: true } });
  if (doctor?.userId === userId) {
    throw new AuthorizationError("VALIDATION_ERROR", "You cannot be your own assistant.", 400);
  }
  await db.$transaction(async (tx) => {
    await tx.doctorAssistant.upsert({
      where: { doctorProfileId_userId: { doctorProfileId: invite.doctorProfileId, userId } },
      create: { doctorProfileId: invite.doctorProfileId, userId, permissions: invite.permissions },
      update: { permissions: invite.permissions },
    });
    await tx.userRole.upsert({
      where: { userId_role: { userId, role: "DOCTOR_ASSISTANT" } },
      create: { userId, role: "DOCTOR_ASSISTANT" },
      update: {},
    });
    await tx.doctorAssistantInvitation.update({
      where: { id: invite.id },
      data: { status: "ACCEPTED", acceptedAt: new Date(), acceptedUserId: userId, inviteTokenHash: `used_${invite.id}` },
    });
    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "doctor.assistant_accepted",
        entityType: "doctor_assistant_invitation",
        entityId: invite.id,
        metadata: { doctorProfileId: invite.doctorProfileId },
      },
    });
  });
  return { doctorProfileId: invite.doctorProfileId };
}

export type ActingDoctor = {
  doctorProfileId: string;
  /** The doctor's own user id: pass it to doctor functions that look the doctor up by user. */
  doctorUserId: string;
  doctorName: string;
  as: "doctor" | "assistant";
  permissions: AssistantPermission[];
};

/**
 * Whose practice this user is working in: their own as a doctor, or the
 * doctor they assist. With `need`, an assistant must hold that permission.
 */
export async function resolveActingDoctor(
  db: PrismaClient,
  userId: string,
  need?: AssistantPermission,
): Promise<ActingDoctor | null> {
  const own = await db.doctorProfile.findUnique({
    where: { userId },
    select: { id: true, displayName: true, user: { select: { name: true } } },
  });
  if (own) {
    return { doctorProfileId: own.id, doctorUserId: userId, doctorName: doctorNameOf(own), as: "doctor", permissions: [...ASSISTANT_PERMISSIONS] };
  }
  const links = await db.doctorAssistant.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: { doctor: { select: { id: true, userId: true, displayName: true, user: { select: { name: true } } } } },
  });
  const link = links.find((l) => !need || l.permissions.includes(need));
  if (!link) return null;
  return {
    doctorProfileId: link.doctor.id,
    doctorUserId: link.doctor.userId,
    doctorName: doctorNameOf(link.doctor),
    as: "assistant",
    permissions: cleanPermissions(link.permissions),
  };
}

/** True when the user is this doctor, or their assistant holding `need`. */
export async function canActForDoctor(
  db: PrismaClient,
  userId: string,
  doctorProfileId: string,
  need: AssistantPermission,
): Promise<"doctor" | "assistant" | null> {
  const doctor = await db.doctorProfile.findUnique({ where: { id: doctorProfileId }, select: { userId: true } });
  if (!doctor) return null;
  if (doctor.userId === userId) return "doctor";
  const link = await db.doctorAssistant.findUnique({
    where: { doctorProfileId_userId: { doctorProfileId, userId } },
    select: { permissions: true },
  });
  return link?.permissions.includes(need) ? "assistant" : null;
}
