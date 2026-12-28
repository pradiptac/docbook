import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getPaymentProvider, type PaymentProvider } from "../payments/provider";
import { notifyUser } from "../engagement/inbox";
import { appLink } from "../engagement/whatsapp";
import { istDateString } from "../engagement/dates";
import {
  appointmentInclude,
  cancelAppointment,
  isExclusionConflict,
  listAvailableSlots,
  type AppointmentWithRelations,
} from "./service";
import { formatIstWeekdayDateTime } from "../utils/date-format";
import { canActForDoctor } from "../doctors/assistants";

/* ---------------- Policy ---------------- */

export type VisitPolicy = {
  patientCanCancel: boolean;
  patientCanReschedule: boolean;
  changeCutoffHours: number;
  maxReschedules: number;
  fullRefundHours: number;
  lateRefundPercent: number;
  /** How the consultation fee is paid for online bookings. */
  paymentMode: PaymentModeValue;
};

export type PaymentModeValue = "ONLINE" | "ONLINE_OR_IN_HAND" | "IN_HAND";
export const PAYMENT_MODES: PaymentModeValue[] = ["ONLINE", "ONLINE_OR_IN_HAND", "IN_HAND"];

export const DEFAULT_VISIT_POLICY: VisitPolicy = {
  patientCanCancel: true,
  patientCanReschedule: true,
  changeCutoffHours: 2,
  maxReschedules: 2,
  fullRefundHours: 24,
  lateRefundPercent: 50,
  paymentMode: "IN_HAND",
};

const POLICY_SELECT = {
  patientCanCancel: true,
  patientCanReschedule: true,
  changeCutoffHours: true,
  maxReschedules: true,
  fullRefundHours: true,
  lateRefundPercent: true,
  paymentMode: true,
} as const;

function int(v: unknown, min: number, max: number, field: string): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new AuthorizationError("VALIDATION_ERROR", `${field} must be between ${min} and ${max}.`, 400);
  }
  return n;
}

/** Validates a (partial) policy update and returns the full, clean policy. */
export function cleanVisitPolicy(current: VisitPolicy, input: Partial<Record<keyof VisitPolicy, unknown>>): VisitPolicy {
  const next = { ...current };
  if (input.patientCanCancel !== undefined) next.patientCanCancel = input.patientCanCancel === true;
  if (input.patientCanReschedule !== undefined) next.patientCanReschedule = input.patientCanReschedule === true;
  if (input.changeCutoffHours !== undefined) next.changeCutoffHours = int(input.changeCutoffHours, 0, 72, "Change cut-off");
  if (input.maxReschedules !== undefined) next.maxReschedules = int(input.maxReschedules, 0, 5, "Reschedules per visit");
  if (input.fullRefundHours !== undefined) next.fullRefundHours = int(input.fullRefundHours, 0, 168, "Full-refund window");
  if (input.lateRefundPercent !== undefined) next.lateRefundPercent = int(input.lateRefundPercent, 0, 100, "Late refund");
  if (input.paymentMode !== undefined) {
    if (!PAYMENT_MODES.includes(input.paymentMode as PaymentModeValue)) {
      throw new AuthorizationError("VALIDATION_ERROR", "Choose how patients pay.", 400);
    }
    next.paymentMode = input.paymentMode as PaymentModeValue;
  }
  return next;
}

function pickPolicy(row: VisitPolicy): VisitPolicy {
  return {
    patientCanCancel: row.patientCanCancel,
    patientCanReschedule: row.patientCanReschedule,
    changeCutoffHours: row.changeCutoffHours,
    maxReschedules: row.maxReschedules,
    fullRefundHours: row.fullRefundHours,
    lateRefundPercent: row.lateRefundPercent,
    paymentMode: row.paymentMode,
  };
}

/**
 * Whether a booking's fee is collected online. ONLINE always is (unless the
 * gateway is down, then the patient pays in hand rather than being blocked);
 * ONLINE_OR_IN_HAND follows the patient's choice, defaulting to online.
 */
export function collectOnline(
  mode: PaymentModeValue,
  patientChoice: "online" | "in_hand" | undefined,
  gatewayUp: boolean,
): boolean {
  if (!gatewayUp || mode === "IN_HAND") return false;
  if (mode === "ONLINE") return true;
  return patientChoice !== "in_hand";
}

async function clinicIdOf(
  db: PrismaClient,
  a: { clinicBranchId: string | null; associationId: string | null },
): Promise<string | null> {
  if (a.clinicBranchId) {
    const b = await db.clinicBranch.findUnique({ where: { id: a.clinicBranchId }, select: { clinicId: true } });
    if (b) return b.clinicId;
  }
  if (a.associationId) {
    const x = await db.clinicDoctorAssociation.findUnique({ where: { id: a.associationId }, select: { clinicId: true } });
    if (x) return x.clinicId;
  }
  return null;
}

/** The clinic's policy when it has one switched on, else the doctor's. */
export async function policyForVisit(
  db: PrismaClient,
  a: { doctorProfileId: string; clinicBranchId: string | null; associationId: string | null },
): Promise<VisitPolicy & { source: "doctor" | "clinic" }> {
  const clinicId = await clinicIdOf(db, a);
  if (clinicId) {
    const c = await db.clinic.findUnique({ where: { id: clinicId }, select: { visitPolicyOn: true, ...POLICY_SELECT } });
    if (c?.visitPolicyOn) return { ...pickPolicy(c), source: "clinic" };
  }
  const d = await db.doctorProfile.findUnique({ where: { id: a.doctorProfileId }, select: POLICY_SELECT });
  return { ...(d ? pickPolicy(d) : DEFAULT_VISIT_POLICY), source: "doctor" };
}

export async function getDoctorVisitPolicy(db: PrismaClient, userId: string): Promise<VisitPolicy> {
  const d = await db.doctorProfile.findUnique({ where: { userId }, select: POLICY_SELECT });
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Start doctor onboarding first.", 404);
  return pickPolicy(d);
}

export async function updateDoctorVisitPolicy(
  db: PrismaClient,
  userId: string,
  input: Partial<Record<keyof VisitPolicy, unknown>>,
): Promise<VisitPolicy> {
  const next = cleanVisitPolicy(await getDoctorVisitPolicy(db, userId), input);
  await db.doctorProfile.update({ where: { userId }, data: next });
  return next;
}

async function ownedClinicId(db: PrismaClient, userId: string, write: boolean): Promise<string> {
  const m = await db.clinicMembership.findFirst({
    where: { userId, ...(write ? { role: "OWNER" as const } : {}) },
    orderBy: { createdAt: "asc" },
    select: { clinicId: true },
  });
  if (!m) throw new AuthorizationError("CLINIC_NOT_FOUND", write ? "Only the clinic owner can change this." : "Clinic not found.", write ? 403 : 404);
  return m.clinicId;
}

export async function getClinicVisitPolicy(db: PrismaClient, userId: string): Promise<VisitPolicy & { enabled: boolean }> {
  const id = await ownedClinicId(db, userId, false);
  const c = await db.clinic.findUniqueOrThrow({ where: { id }, select: { visitPolicyOn: true, ...POLICY_SELECT } });
  return { ...pickPolicy(c), enabled: c.visitPolicyOn };
}

export async function updateClinicVisitPolicy(
  db: PrismaClient,
  userId: string,
  input: Partial<Record<keyof VisitPolicy | "enabled", unknown>>,
): Promise<VisitPolicy & { enabled: boolean }> {
  const id = await ownedClinicId(db, userId, true);
  const cur = await getClinicVisitPolicy(db, userId);
  const next = cleanVisitPolicy(cur, input);
  const enabled = input.enabled === undefined ? cur.enabled : input.enabled === true;
  await db.clinic.update({ where: { id }, data: { ...next, visitPolicyOn: enabled } });
  return { ...next, enabled };
}

/* ---------------- What the patient may do ---------------- */

export type ChangeBlock = "state" | "policy" | "cutoff" | "limit" | null;

export type PatientChangeOptions = {
  canCancel: boolean;
  canReschedule: boolean;
  cancelBlock: ChangeBlock;
  rescheduleBlock: ChangeBlock;
  /** Percent of the amount paid that a cancel now would refund. */
  refundPercent: number;
  refundPaise: number;
  paidPaise: number;
  /** Last moment for a full refund (null when it has passed or no policy window). */
  fullRefundUntil: string | null;
  /** After this, the patient can no longer change the visit online. */
  changesCloseAt: string;
  /** Doctor or clinic moved this visit: one free change, full refund. */
  freeChange: boolean;
  reschedulesLeft: number;
};

const FREE_CHANGE_DAYS = 7;

export function patientChangeOptions(
  policy: VisitPolicy,
  a: {
    status: string;
    startsAt: Date;
    rescheduleCount: number;
    providerChangedAt: Date | null;
  },
  paidPaise: number,
  now = new Date(),
): PatientChangeOptions {
  const start = a.startsAt.getTime();
  const hoursUntil = (start - now.getTime()) / 3_600_000;
  const freeChange =
    a.providerChangedAt != null && now.getTime() - a.providerChangedAt.getTime() < FREE_CHANGE_DAYS * 86_400_000;
  const changesCloseAt = new Date(start - policy.changeCutoffHours * 3_600_000);
  const unconfirmed = a.status === "HELD" || a.status === "PENDING_CONFIRMATION";
  const open = a.status === "CONFIRMED" || unconfirmed;
  const started = hoursUntil <= 0;

  let cancelBlock: ChangeBlock = null;
  if (!open || started) cancelBlock = "state";
  else if (!unconfirmed && !freeChange && !policy.patientCanCancel) cancelBlock = "policy";
  else if (!unconfirmed && !freeChange && now >= changesCloseAt) cancelBlock = "cutoff";

  const reschedulesLeft = Math.max(0, policy.maxReschedules - a.rescheduleCount);
  let rescheduleBlock: ChangeBlock = null;
  if (a.status !== "CONFIRMED" || started) rescheduleBlock = "state";
  else if (!freeChange && !policy.patientCanReschedule) rescheduleBlock = "policy";
  else if (!freeChange && now >= changesCloseAt) rescheduleBlock = "cutoff";
  else if (!freeChange && reschedulesLeft <= 0) rescheduleBlock = "limit";

  const full = freeChange || hoursUntil >= policy.fullRefundHours;
  const refundPercent = full ? 100 : policy.lateRefundPercent;
  const fullUntil = start - policy.fullRefundHours * 3_600_000;
  return {
    canCancel: cancelBlock == null,
    canReschedule: rescheduleBlock == null,
    cancelBlock,
    rescheduleBlock,
    refundPercent,
    refundPaise: Math.floor((paidPaise * refundPercent) / 100),
    paidPaise,
    fullRefundUntil: !freeChange && fullUntil > now.getTime() ? new Date(fullUntil).toISOString() : null,
    changesCloseAt: changesCloseAt.toISOString(),
    freeChange,
    reschedulesLeft,
  };
}

/** Amount still held for this visit: paid minus refunds that did not fail. */
export async function paidForVisit(db: PrismaClient, appointmentId: string): Promise<number> {
  const payments = await db.payment.findMany({
    where: { appointmentId, status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING"] } },
    select: { amountPaise: true, refunds: { where: { status: { not: "FAILED" } }, select: { amountPaise: true } } },
  });
  return payments.reduce(
    (sum, p) => sum + Math.max(0, p.amountPaise - p.refunds.reduce((s, r) => s + r.amountPaise, 0)),
    0,
  );
}

/* ---------------- Who is acting ---------------- */

export type ChangeRole = "patient" | "doctor" | "clinic" | "admin";

async function actorRole(
  db: PrismaClient,
  userId: string,
  a: { patientUserId: string; doctorProfileId: string; clinicBranchId: string | null; associationId: string | null },
): Promise<ChangeRole | null> {
  if (a.patientUserId === userId) return "patient";
  const doctor = await db.doctorProfile.findUnique({ where: { id: a.doctorProfileId }, select: { userId: true } });
  if (doctor?.userId === userId) return "doctor";
  // The doctor's PA or assistant with booking rights changes visits for the doctor.
  if ((await canActForDoctor(db, userId, a.doctorProfileId, "booking")) === "assistant") return "doctor";
  const clinicId = await clinicIdOf(db, a);
  if (clinicId) {
    // Clinic staff change visits (and so trigger refunds) only with the queue permission.
    const m = await db.clinicMembership.findFirst({ where: { userId, clinicId }, select: { role: true, permissions: true } });
    if (m && (m.role === "OWNER" || m.permissions.includes("queue:manage"))) return "clinic";
  }
  const admin = await db.userRole.findFirst({ where: { userId, role: "SUPER_ADMIN" }, select: { id: true } });
  return admin ? "admin" : null;
}

async function loadForChange(db: PrismaClient, userId: string, appointmentId: string) {
  const a = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      ...appointmentInclude,
      doctor: { select: { id: true, slug: true, displayName: true, consultationFeePaise: true, userId: true, user: { select: { name: true } } } },
    },
  });
  if (!a) throw new AuthorizationError("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
  const role = await actorRole(db, userId, a);
  if (!role) throw new AuthorizationError("FORBIDDEN", "You cannot change this visit.", 403);
  return { a, role };
}

const BLOCK_MESSAGE: Record<Exclude<ChangeBlock, null>, string> = {
  state: "This visit can no longer be changed.",
  policy: "Online changes are not allowed for this visit. Please call the clinic.",
  cutoff: "Online changes have closed for this visit. Please call the clinic.",
  limit: "This visit has already been moved the most times allowed. Please call the clinic.",
};

/** Change options for the patient's own visit, for the visit page and API. */
export async function visitChangeInfo(db: PrismaClient, patientUserId: string, appointmentId: string, now = new Date()) {
  const a = await db.appointment.findFirst({
    where: { id: appointmentId, patientUserId },
    select: {
      id: true,
      status: true,
      startsAt: true,
      rescheduleCount: true,
      providerChangedAt: true,
      doctorProfileId: true,
      clinicBranchId: true,
      associationId: true,
    },
  });
  if (!a) throw new AuthorizationError("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
  const policy = await policyForVisit(db, a);
  const options = patientChangeOptions(policy, a, await paidForVisit(db, a.id), now);
  return { policy, options };
}

/* ---------------- Refunds ---------------- */

export type RefundOutcome = { refundedPaise: number; pending: boolean; failed: boolean };

/**
 * Refunds `percent` of what is still held for the visit, through the payment
 * provider. A provider error never undoes the cancel: the visit is marked
 * REFUND_PENDING and an audit row lets an admin finish it by hand.
 */
export async function refundVisit(
  db: PrismaClient,
  appointmentId: string,
  percent: number,
  actorUserId: string,
  reason: string,
  provider?: PaymentProvider,
): Promise<RefundOutcome> {
  const { outcome: out, heldBefore: paidBefore } = await refundHeldPayments(
    db,
    { appointmentId },
    percent,
    actorUserId,
    reason,
    { appointmentId },
    provider,
  );
  if (out.refundedPaise > 0 || out.failed) {
    await db.appointment.update({
      where: { id: appointmentId },
      data: {
        paymentStatus: out.failed || out.pending
          ? "REFUND_PENDING"
          : out.refundedPaise >= paidBefore
            ? "REFUNDED"
            : "PARTIALLY_REFUNDED",
      },
    });
    await db.auditLog.create({
      data: {
        actorId: actorUserId,
        action: "appointment.refunded",
        entityType: "appointment",
        entityId: appointmentId,
        metadata: { percent, refundedPaise: out.refundedPaise, pending: out.pending, failed: out.failed },
      },
    });
  }
  return out;
}

/**
 * Refunds `percent` of what is still held on the matching paid payments,
 * through the payment provider. Shared by visit cancels and instant-consult
 * refunds. A provider error is recorded (audit row) instead of thrown.
 */
export async function refundHeldPayments(
  db: PrismaClient,
  where: { appointmentId?: string; instantConsultId?: string; carePlanSubscriptionId?: string; labBookingId?: string; reachCampaignId?: string; secondOpinionId?: string; tourismFeeId?: string },
  percent: number,
  actorUserId: string | null,
  reason: string,
  notes: Record<string, string>,
  provider?: PaymentProvider,
  /** Send exactly this much (never more than is held) instead of the percentage. */
  exactPaise?: number,
): Promise<{ outcome: RefundOutcome; heldBefore: number }> {
  const out: RefundOutcome = { refundedPaise: 0, pending: false, failed: false };
  if (percent <= 0) return { outcome: out, heldBefore: 0 };
  const payments = await db.payment.findMany({
    where: { ...where, status: { in: ["PAID", "PARTIALLY_REFUNDED"] } },
    include: { refunds: { where: { status: { not: "FAILED" } }, select: { amountPaise: true } } },
  });
  for (const p of payments) {
    const held = p.amountPaise - p.refunds.reduce((s, r) => s + r.amountPaise, 0);
    const amountPaise = exactPaise !== undefined ? Math.min(held, exactPaise) : Math.floor((held * Math.min(100, percent)) / 100);
    if (amountPaise <= 0 || !p.providerPaymentId) continue;
    try {
      // Resolved here so "payments not configured" is a recorded failure,
      // not an error after the visit is already cancelled.
      const r = await (provider ?? getPaymentProvider()).createRefund({
        providerPaymentId: p.providerPaymentId,
        amountPaise,
        notes: { reason: reason.slice(0, 200), ...notes },
      });
      const processed = r.status === "processed";
      await db.refund.create({
        data: {
          paymentId: p.id,
          amountPaise,
          status: processed ? "PROCESSED" : "PENDING",
          providerRefundId: r.providerRefundId,
          reason,
          processedAt: processed ? new Date() : null,
        },
      });
      const fully = amountPaise >= held;
      await db.payment.update({
        where: { id: p.id },
        data: { status: fully ? (processed ? "REFUNDED" : "REFUND_PENDING") : "PARTIALLY_REFUNDED" },
      });
      out.refundedPaise += amountPaise;
      if (!processed) out.pending = true;
      if (fully) {
        // Spent credit goes back, an unused coupon is released, a referral reward is reversed.
        const { onOfferPaymentRefunded } = await import("../offers/checkout");
        await onOfferPaymentRefunded(db, p.id).catch(() => undefined);
      }
    } catch (err) {
      out.failed = true;
      await db.auditLog.create({
        data: {
          actorId: actorUserId,
          action: "payment.refund_failed",
          entityType: "payment",
          entityId: p.id,
          metadata: { ...notes, amountPaise, error: String(err).slice(0, 300) },
        },
      });
    }
  }
  // What was still held before this refund (earlier refunds already left).
  const heldBefore = payments.reduce(
    (s, p) => s + p.amountPaise - p.refunds.reduce((r, x) => r + x.amountPaise, 0),
    0,
  );
  return { outcome: out, heldBefore };
}

/* ---------------- Cancel ---------------- */

export const CANCEL_REASONS = {
  doctor_unavailable: "Doctor unavailable",
  emergency: "Medical emergency",
  clinic_closed: "Clinic closed",
  patient_asked: "Patient asked to cancel",
  other: "Other",
} as const;

export type CancelReasonCode = keyof typeof CANCEL_REASONS;

function doctorName(a: { doctor: { displayName: string | null; slug: string; user?: { name: string } | null } }) {
  return a.doctor.displayName?.trim() || a.doctor.user?.name || a.doctor.slug;
}

function whenIst(d: Date): string {
  return formatIstWeekdayDateTime(d);
}

/**
 * Cancel a visit as the patient (policy and refund rules apply) or as the
 * doctor, clinic or admin (always a full refund). Returns the refund too.
 */
export async function cancelVisit(
  db: PrismaClient,
  actorUserId: string,
  appointmentId: string,
  input: { reason?: string | null; reasonCode?: string | null } = {},
  provider?: PaymentProvider,
  now = new Date(),
): Promise<{ appointment: AppointmentWithRelations; refund: RefundOutcome; refundPercent: number; by: ChangeRole }> {
  const { a, role } = await loadForChange(db, actorUserId, appointmentId);
  const code = input.reasonCode && input.reasonCode in CANCEL_REASONS ? (input.reasonCode as CancelReasonCode) : null;
  const note = input.reason?.trim().slice(0, 300) || null;
  const reason = [code ? CANCEL_REASONS[code] : null, note].filter(Boolean).join(": ") || undefined;

  let refundPercent = 100;
  if (role === "patient") {
    const policy = await policyForVisit(db, a);
    const opts = patientChangeOptions(policy, a, await paidForVisit(db, a.id), now);
    if (!opts.canCancel) throw new AuthorizationError("CHANGE_NOT_ALLOWED", BLOCK_MESSAGE[opts.cancelBlock ?? "state"], 409);
    refundPercent = opts.refundPercent;
  } else if (!["HELD", "PENDING_CONFIRMATION", "CONFIRMED", "CHECKED_IN"].includes(a.status)) {
    throw new AuthorizationError("INVALID_STATE", BLOCK_MESSAGE.state, 409);
  }

  const updated = await cancelAppointment(db, actorUserId, a.id, reason, { by: role });
  const refund = await refundVisit(db, a.id, refundPercent, actorUserId, reason ?? "Visit cancelled", provider);

  if (role === "patient") {
    if (a.doctor.userId) {
      await notifyUser(db, {
        userId: a.doctor.userId,
        kind: "appointment",
        title: `${a.familyMember?.fullName ?? a.patient.name} cancelled ${whenIst(a.startsAt)}`,
        body: note ?? "The slot is open again for booking.",
        href: "/doctor/appointments",
      }).catch(() => undefined);
    }
  } else if (refund.refundedPaise > 0) {
    await notifyUser(
      db,
      {
        userId: a.patientUserId,
        kind: "appointment",
        title: `Full refund started: ₹${Math.round(refund.refundedPaise / 100)}`,
        body: `Your visit with ${doctorName(a)} was cancelled. The refund usually reaches your account in 5–7 working days.`,
        href: `/patient/appointments`,
      },
      { push: false },
    ).catch(() => undefined);
  }
  return { appointment: updated, refund, refundPercent, by: role };
}

/* ---------------- Reschedule ---------------- */

/** Free slots for moving this visit (same doctor and place) on `date`. */
export async function slotsForChange(db: PrismaClient, actorUserId: string, appointmentId: string, date: string) {
  const { a } = await loadForChange(db, actorUserId, appointmentId);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new AuthorizationError("VALIDATION_ERROR", "Pick a date.", 400);
  const res = await listAvailableSlots(db, {
    doctorSlug: a.doctor.slug,
    date,
    locationId: a.practiceLocationId ?? undefined,
    associationId: a.associationId ?? undefined,
  });
  const nowMs = Date.now();
  return {
    date,
    current: a.startsAt.toISOString(),
    slots: res.slots.filter((s) => new Date(s.startsAt).getTime() > nowMs).map((s) => ({ startsAt: s.startsAt, endsAt: s.endsAt })),
  };
}

/**
 * Move a visit to another free slot in place: the payment, family member and
 * history stay with it. Patients are held to the policy; a move by the doctor
 * or clinic gives the patient one free change.
 */
export async function rescheduleVisit(
  db: PrismaClient,
  actorUserId: string,
  appointmentId: string,
  input: { startsAt: string; reason?: string | null },
  now = new Date(),
): Promise<{ appointment: AppointmentWithRelations; by: ChangeRole }> {
  const { a, role } = await loadForChange(db, actorUserId, appointmentId);
  const to = new Date(input.startsAt);
  if (Number.isNaN(to.getTime()) || to <= now) {
    throw new AuthorizationError("VALIDATION_ERROR", "Pick a time in the future.", 400);
  }
  if (to.getTime() === a.startsAt.getTime()) {
    throw new AuthorizationError("VALIDATION_ERROR", "That is the current time. Pick another slot.", 400);
  }
  let usedFreeChange = false;
  if (role === "patient") {
    const policy = await policyForVisit(db, a);
    const opts = patientChangeOptions(policy, a, 0, now);
    if (!opts.canReschedule) throw new AuthorizationError("CHANGE_NOT_ALLOWED", BLOCK_MESSAGE[opts.rescheduleBlock ?? "state"], 409);
    usedFreeChange = opts.freeChange;
  } else if (a.status !== "CONFIRMED" && a.status !== "PENDING_CONFIRMATION") {
    throw new AuthorizationError("INVALID_STATE", "Only upcoming visits can be moved.", 409);
  }

  const free = await slotsForChange(db, actorUserId, a.id, istDateString(to));
  if (!free.slots.some((s) => new Date(s.startsAt).getTime() === to.getTime())) {
    throw new AuthorizationError("SLOT_UNAVAILABLE", "That time is no longer free. Pick another slot.", 409);
  }
  const durationMs = a.endsAt.getTime() - a.startsAt.getTime();
  const reason = input.reason?.trim().slice(0, 300) || null;

  let updated: AppointmentWithRelations;
  try {
    updated = await db.appointment.update({
      // Only if nobody moved it meanwhile: two quick moves can't both use
      // the same free change or skip the reschedule limit.
      where: { id: a.id, startsAt: a.startsAt, rescheduleCount: a.rescheduleCount },
      data: {
        startsAt: to,
        endsAt: new Date(to.getTime() + durationMs),
        reminder24hSentAt: null,
        reminder2hSentAt: null,
        ...(role === "patient"
          ? { rescheduleCount: usedFreeChange ? a.rescheduleCount : a.rescheduleCount + 1, providerChangedAt: null }
          : { providerChangedAt: now }),
        statusHistory: {
          create: {
            fromStatus: a.status,
            toStatus: a.status,
            actorId: actorUserId,
            metadata: { rescheduled: true, from: a.startsAt.toISOString(), to: to.toISOString(), by: role, reason },
          },
        },
      },
      include: appointmentInclude,
    });
  } catch (err) {
    if (isExclusionConflict(err)) {
      throw new AuthorizationError("SLOT_UNAVAILABLE", "That time was just taken. Pick another slot.", 409);
    }
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      throw new AuthorizationError("ALREADY_CHANGED", "This visit was just changed. Refresh and try again.", 409);
    }
    throw err;
  }

  await db.auditLog.create({
    data: {
      actorId: actorUserId,
      action: "appointment.rescheduled",
      entityType: "appointment",
      entityId: a.id,
      metadata: { from: a.startsAt.toISOString(), to: to.toISOString(), by: role },
    },
  });

  const name = doctorName(a);
  if (role === "patient") {
    if (a.doctor.userId) {
      await notifyUser(db, {
        userId: a.doctor.userId,
        kind: "appointment",
        title: `${a.familyMember?.fullName ?? a.patient.name} moved their visit`,
        body: `${whenIst(a.startsAt)} → ${whenIst(to)}`,
        href: "/doctor/appointments",
      }).catch(() => undefined);
    }
  } else {
    await notifyUser(
      db,
      {
        userId: a.patientUserId,
        kind: "appointment",
        title: `Your visit with ${name} has moved to ${whenIst(to)}`,
        body: reason
          ? `${reason}. If the new time doesn't suit you, pick another or cancel for a full refund.`
          : "If the new time doesn't suit you, pick another or cancel for a full refund.",
        href: `/patient/appointments`,
      },
      { whatsapp: { template: "visit_changed", params: [name, whenIst(to), appLink("/patient/appointments")] } },
    ).catch(() => undefined);
  }

  const { emitAppointmentEvent } = await import("../webhooks/service");
  await emitAppointmentEvent(db, "appointment.rescheduled", updated, {
    previousStartsAt: a.startsAt.toISOString(),
    by: role,
  }).catch(() => undefined);
  return { appointment: updated, by: role };
}
