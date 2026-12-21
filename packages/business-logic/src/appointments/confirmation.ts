import type { PrismaClient } from "@docbook/database";
import { timingSafeEqual } from "node:crypto";
import { AuthorizationError } from "../authz/permissions";
import { hashToken } from "../security/field-crypto";
import { cancelVisit, paidForVisit, patientChangeOptions, policyForVisit, type ChangeBlock } from "./changes";

/*
 * "Confirm or cancel" link sent with the day-before reminder. The token is the
 * credential (no login): appointment id + expiry (the visit's end) signed with
 * an HMAC keyed like field-crypto (DOCBOOK_DATA_KEY / BETTER_AUTH_SECRET).
 * Format: <appointmentId>.<expiry seconds, base36>.<32 hex signature>, all lowercase.
 */

function sign(payload: string): string {
  // Lowercase hex: public paths with capitals are redirected to lowercase.
  return hashToken(`visit-action:${payload}`).slice(0, 32);
}

/** Signed link token for one visit; valid until `expiresAt` (normally the visit end). */
export function visitActionToken(appointmentId: string, expiresAt: Date): string {
  const exp = Math.floor(expiresAt.getTime() / 1000).toString(36);
  const payload = `${appointmentId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

/** The appointment id when the token is genuine and not expired, else null. */
export function verifyVisitActionToken(token: string, now = new Date()): { appointmentId: string; expiresAt: Date } | null {
  if (typeof token !== "string" || token.length > 120) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts as [string, string, string];
  if (!/^[a-z0-9]{8,40}$/.test(id) || !/^[0-9a-z]{1,10}$/.test(exp) || !/^[0-9a-f]{32}$/.test(sig)) return null;
  const expected = Buffer.from(sign(`${id}.${exp}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const expiresAt = new Date(parseInt(exp, 36) * 1000);
  if (!Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= now.getTime()) return null;
  return { appointmentId: id, expiresAt };
}

/** Short public link for the reminder (empty base gives a relative path). */
export function visitActionLink(appointment: { id: string; endsAt: Date }, appUrl: string): string {
  return `${appUrl.replace(/\/$/, "")}/v/${visitActionToken(appointment.id, appointment.endsAt)}`;
}

export type ConfirmBlock = "state" | "started" | null;

/** Pure guard: only CONFIRMED visits that have not started can be confirmed. */
export function confirmBlock(a: { status: string; startsAt: Date }, now: Date): ConfirmBlock {
  if (a.status !== "CONFIRMED") return "state";
  if (a.startsAt.getTime() <= now.getTime()) return "started";
  return null;
}

/** Patient taps "I'll be there". Idempotent: a second tap keeps the first time. */
export async function confirmVisitByPatient(db: PrismaClient, appointmentId: string, now = new Date()) {
  const a = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: { id: true, status: true, startsAt: true, patientConfirmedAt: true },
  });
  if (!a) throw new AuthorizationError("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
  if (a.patientConfirmedAt) return { confirmedAt: a.patientConfirmedAt, already: true };
  const block = confirmBlock(a, now);
  if (block) throw new AuthorizationError("INVALID_STATE", "This visit can no longer be confirmed.", 409);
  // Guarded update so two quick taps cannot both write.
  const res = await db.appointment.updateMany({
    where: { id: a.id, status: "CONFIRMED", patientConfirmedAt: null },
    data: { patientConfirmedAt: now },
  });
  if (res.count === 0) {
    const again = await db.appointment.findUnique({ where: { id: a.id }, select: { patientConfirmedAt: true } });
    if (again?.patientConfirmedAt) return { confirmedAt: again.patientConfirmedAt, already: true };
    throw new AuthorizationError("INVALID_STATE", "This visit can no longer be confirmed.", 409);
  }
  await db.auditLog
    .create({ data: { actorId: null, action: "appointment.patient_confirmed", entityType: "appointment", entityId: a.id, metadata: { via: "visit_link" } } })
    .catch(() => undefined);
  return { confirmedAt: now, already: false };
}

/** Reasons a patient can pick on the link page. */
export const PATIENT_CANCEL_REASONS = {
  feeling_better: "Feeling better",
  cannot_make_it: "Cannot make it at this time",
  booked_elsewhere: "Booked another doctor",
  travel: "Travelling",
  other: "Other",
} as const;
export type PatientCancelReason = keyof typeof PATIENT_CANCEL_REASONS;

const BLOCK_TEXT: Record<Exclude<ChangeBlock, null>, string> = {
  state: "This visit can no longer be changed online.",
  policy: "Online cancellation is not allowed for this visit. Please call the clinic.",
  cutoff: "Online changes have closed for this visit. Please call the clinic.",
  limit: "Please call the clinic to change this visit.",
};

/** What the public link page shows: the visit and what cancelling now would mean. */
export async function visitActionInfo(db: PrismaClient, appointmentId: string, now = new Date()) {
  const a = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: {
      id: true,
      status: true,
      startsAt: true,
      endsAt: true,
      modality: true,
      rescheduleCount: true,
      providerChangedAt: true,
      patientConfirmedAt: true,
      doctorProfileId: true,
      clinicBranchId: true,
      associationId: true,
      visitAddress: true,
      doctor: { select: { displayName: true, slug: true, user: { select: { name: true } } } },
      clinicBranch: { select: { name: true, addressLine1: true, city: true, clinic: { select: { name: true } } } },
      practiceLocation: { select: { name: true, addressLine1: true, city: true } },
      familyMember: { select: { fullName: true } },
      patient: { select: { name: true } },
    },
  });
  if (!a) return null;
  const policy = await policyForVisit(db, a);
  const paid = await paidForVisit(db, a.id);
  const opts = patientChangeOptions(policy, a, paid, now);
  const where = a.clinicBranch
    ? { name: `${a.clinicBranch.clinic.name}, ${a.clinicBranch.name}`, address: [a.clinicBranch.addressLine1, a.clinicBranch.city].filter(Boolean).join(", ") }
    : a.practiceLocation
      ? { name: a.practiceLocation.name, address: [a.practiceLocation.addressLine1, a.practiceLocation.city].filter(Boolean).join(", ") }
      : null;
  return {
    id: a.id,
    status: a.status,
    startsAt: a.startsAt.toISOString(),
    endsAt: a.endsAt.toISOString(),
    modality: a.modality,
    patientName: a.familyMember?.fullName ?? a.patient.name,
    doctorName: a.doctor.displayName?.trim() || a.doctor.user?.name || a.doctor.slug,
    doctorSlug: a.doctor.slug,
    where,
    homeVisit: a.modality === "HOME_VISIT",
    patientConfirmedAt: a.patientConfirmedAt?.toISOString() ?? null,
    canConfirm: !a.patientConfirmedAt && confirmBlock(a, now) == null,
    canCancel: opts.canCancel,
    cancelBlockText: opts.cancelBlock ? BLOCK_TEXT[opts.cancelBlock] : null,
    paidPaise: opts.paidPaise,
    refundPercent: opts.refundPercent,
    refundPaise: opts.refundPaise,
    fullRefundUntil: opts.fullRefundUntil,
  };
}

/**
 * Patient cancels from the link. Runs the normal patient cancel (policy,
 * refund, doctor notice, waitlist offer, webhooks) acting as the patient.
 */
export async function cancelVisitByPatientLink(
  db: PrismaClient,
  appointmentId: string,
  input: { reason?: string | null; note?: string | null } = {},
  now = new Date(),
) {
  const a = await db.appointment.findUnique({ where: { id: appointmentId }, select: { patientUserId: true } });
  if (!a) throw new AuthorizationError("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
  const code = input.reason && input.reason in PATIENT_CANCEL_REASONS ? (input.reason as PatientCancelReason) : "other";
  const note = input.note?.trim().slice(0, 200);
  const reason = [PATIENT_CANCEL_REASONS[code], note].filter(Boolean).join(" - ");
  const res = await cancelVisit(db, a.patientUserId, appointmentId, { reasonCode: "patient_asked", reason }, undefined, now);
  return { refund: res.refund, refundPercent: res.refundPercent };
}
