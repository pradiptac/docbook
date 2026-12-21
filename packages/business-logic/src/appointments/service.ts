import { randomUUID } from "node:crypto";
import type { AppointmentStatus, Prisma, PrismaClient } from "@docbook/database";
import type {
  CreateHoldInput,
  RescheduleAppointmentInput,
} from "@docbook/validation";
import { enqueueHoldExpiry } from "@docbook/queue";
import { AuthorizationError } from "../authz/permissions";
import {
  notifyAppointmentCancelled,
  notifyAppointmentConfirmed,
} from "../notifications/service";
import { assertFamilyMemberOwned } from "../patients/family";
import { checkHomeVisit } from "./home-visit";
import { hasFeature, recordUsage } from "../subscriptions/service";
import {
  type WeeklySlot,
  istDateDayOfWeek,
  istWallToUtc,
  parseHm,
  parseIsoDate,
  utcToIstParts,
} from "./time";

export const HOLD_TTL_MS = 5 * 60 * 1000;
const HOLD_EXPIRY_JOB_BUFFER_MS = 2_000;
/** Statuses that reserve the doctor's calendar (overlap exclusion). */
export const ACTIVE_STATUSES: AppointmentStatus[] = [
  "HELD",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
];
/** Alias used by OPD queue helpers. */
export const ACTIVE_QUEUE_STATUSES = ACTIVE_STATUSES;

export const appointmentInclude = {
  doctor: {
    select: {
      id: true,
      slug: true,
      displayName: true,
      consultationFeePaise: true,
    },
  },
  patient: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
    },
  },
  familyMember: {
    select: {
      id: true,
      fullName: true,
      relationship: true,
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
} satisfies Prisma.AppointmentInclude;

export type AppointmentWithRelations = Prisma.AppointmentGetPayload<{
  include: typeof appointmentInclude;
}>;

export type SlotDto = {
  startsAt: string;
  endsAt: string;
  feePaise: number | null;
};

function asWeeklySlots(value: unknown): WeeklySlot[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (s): s is WeeklySlot =>
      s &&
      typeof s === "object" &&
      typeof (s as WeeklySlot).day === "number" &&
      typeof (s as WeeklySlot).start === "string" &&
      typeof (s as WeeklySlot).end === "string",
  );
}

export async function expireStaleHolds(
  db: PrismaClient,
  doctorProfileId?: string,
): Promise<number> {
  const result = await db.appointment.updateMany({
    where: {
      status: "HELD",
      expiresAt: { lt: new Date() },
      ...(doctorProfileId ? { doctorProfileId } : {}),
    },
    data: { status: "EXPIRED" },
  });
  return result.count;
}

async function loadDoctorForBooking(db: PrismaClient, slug: string) {
  const doctor = await db.doctorProfile.findUnique({
    where: { slug },
    include: {
      locations: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
    },
  });
  if (!doctor || doctor.verificationStatus !== "APPROVED") {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor is not available for booking.",
      404,
    );
  }
  return doctor;
}

type ScheduleContext = {
  weekly: WeeklySlot[];
  durationMin: number;
  noticeHours: number;
  advanceDays: number;
  timezone: string;
  feePaise: number | null;
  practiceLocationId: string | null;
  associationId: string | null;
  clinicBranchId: string | null;
};

async function resolveSchedule(
  db: PrismaClient,
  doctor: Awaited<ReturnType<typeof loadDoctorForBooking>>,
  opts: { locationId?: string; associationId?: string },
): Promise<ScheduleContext> {
  if (opts.associationId) {
    const association = await db.clinicDoctorAssociation.findUnique({
      where: { id: opts.associationId },
      include: {
        branch: true,
        permissions: { select: { canReceiveBookings: true } },
        schedules: { where: { isActive: true }, take: 1 },
      },
    });
    if (
      !association ||
      association.doctorProfileId !== doctor.id ||
      association.status !== "ACTIVE" ||
      // The clinic switched off bookings for this doctor, or closed the branch.
      association.permissions?.canReceiveBookings === false ||
      (association.branch && !association.branch.isActive)
    ) {
      throw new AuthorizationError(
        "ASSOCIATION_NOT_FOUND",
        "Active clinic association not found.",
        404,
      );
    }
    const schedule = association.schedules[0];
    const weekly = asWeeklySlots(
      schedule?.weeklyAvailability ?? doctor.weeklyAvailability,
    );
    if (weekly.length === 0) {
      throw new AuthorizationError(
        "NO_AVAILABILITY",
        "No weekly availability configured for this clinic association.",
        400,
      );
    }
    return {
      weekly,
      durationMin:
        schedule?.slotDurationMin ?? doctor.appointmentDurationMin ?? 30,
      noticeHours:
        schedule?.bookingNoticeHours ?? doctor.bookingNoticeHours ?? 2,
      advanceDays:
        schedule?.advanceBookingDays ?? doctor.advanceBookingDays ?? 30,
      timezone: schedule?.timezone ?? "Asia/Kolkata",
      feePaise: association.feeOverridePaise ?? doctor.consultationFeePaise,
      practiceLocationId: null,
      associationId: association.id,
      clinicBranchId: association.clinicBranchId,
    };
  }

  const location =
    (opts.locationId
      ? doctor.locations.find((l) => l.id === opts.locationId)
      : doctor.locations.find((l) => l.isPrimary) ?? doctor.locations[0]) ??
    null;
  if (!location) {
    throw new AuthorizationError(
      "LOCATION_NOT_FOUND",
      "Doctor has no practice location.",
      404,
    );
  }
  const weekly = asWeeklySlots(doctor.weeklyAvailability);
  if (weekly.length === 0) {
    throw new AuthorizationError(
      "NO_AVAILABILITY",
      "Doctor has no weekly availability.",
      400,
    );
  }
  return {
    weekly,
    durationMin: doctor.appointmentDurationMin ?? 30,
    noticeHours: doctor.bookingNoticeHours ?? 2,
    advanceDays: doctor.advanceBookingDays ?? 30,
    timezone: location.timezone || "Asia/Kolkata",
    feePaise: doctor.consultationFeePaise,
    practiceLocationId: location.id,
    associationId: null,
    clinicBranchId: null,
  };
}

function generateCandidateSlots(
  date: string,
  schedule: ScheduleContext,
  now: Date,
): Array<{ startsAt: Date; endsAt: Date }> {
  const { year, month, day } = parseIsoDate(date);
  const dayOfWeek = istDateDayOfWeek(year, month, day);
  const windows = schedule.weekly.filter((w) => w.day === dayOfWeek);
  if (windows.length === 0) return [];

  const earliest = new Date(now.getTime() + schedule.noticeHours * 3600_000);
  const latestDay = new Date(now.getTime() + schedule.advanceDays * 86400_000);
  const dayStart = istWallToUtc(year, month, day, 0);
  if (dayStart > latestDay) return [];

  const slots: Array<{ startsAt: Date; endsAt: Date }> = [];
  for (const window of windows) {
    const startMin = parseHm(window.start);
    const endMin = parseHm(window.end);
    for (
      let cursor = startMin;
      cursor + schedule.durationMin <= endMin;
      cursor += schedule.durationMin
    ) {
      const startsAt = istWallToUtc(year, month, day, cursor);
      const endsAt = istWallToUtc(
        year,
        month,
        day,
        cursor + schedule.durationMin,
      );
      if (startsAt < earliest) continue;
      slots.push({ startsAt, endsAt });
    }
  }
  return slots;
}

export async function listAvailableSlots(
  db: PrismaClient,
  input: {
    doctorSlug: string;
    date: string;
    locationId?: string;
    associationId?: string;
  },
): Promise<{
  timezone: string;
  durationMin: number;
  feePaise: number | null;
  practiceLocationId: string | null;
  associationId: string | null;
  clinicBranchId: string | null;
  /** How the fee is paid: ONLINE, ONLINE_OR_IN_HAND or IN_HAND. */
  paymentMode: "ONLINE" | "ONLINE_OR_IN_HAND" | "IN_HAND";
  slots: SlotDto[];
}> {
  const doctor = await loadDoctorForBooking(db, input.doctorSlug);
  await expireStaleHolds(db, doctor.id);
  const schedule = await resolveSchedule(db, doctor, {
    locationId: input.locationId,
    associationId: input.associationId,
  });
  const { policyForVisit } = await import("./changes");
  const { paymentMode } = await policyForVisit(db, {
    doctorProfileId: doctor.id,
    clinicBranchId: schedule.clinicBranchId,
    associationId: schedule.associationId,
  });

  const { year, month, day } = parseIsoDate(input.date);
  const dayDate = new Date(Date.UTC(year, month - 1, day));
  // Doctor-wide leave (null location + association) blocks every context;
  // location/association-specific rows still apply when present.
  const exception = await db.scheduleException.findFirst({
    where: {
      doctorProfileId: doctor.id,
      date: dayDate,
      isClosed: true,
      OR: [
        { practiceLocationId: null, associationId: null },
        ...(schedule.practiceLocationId
          ? [{ practiceLocationId: schedule.practiceLocationId }]
          : []),
        ...(schedule.associationId
          ? [{ associationId: schedule.associationId }]
          : []),
      ],
    },
  });
  if (exception) {
    return {
      timezone: schedule.timezone,
      durationMin: schedule.durationMin,
      feePaise: schedule.feePaise,
      practiceLocationId: schedule.practiceLocationId,
      associationId: schedule.associationId,
      clinicBranchId: schedule.clinicBranchId,
      paymentMode,
      slots: [],
    };
  }

  // A partial-day exception (isClosed=false) sets that day's working hours:
  // only slots inside [startMinute, endMinute) stay bookable.
  const hours = await db.scheduleException.findFirst({
    where: {
      doctorProfileId: doctor.id,
      date: dayDate,
      isClosed: false,
      startMinute: { not: null },
      endMinute: { not: null },
      OR: [
        { practiceLocationId: null, associationId: null },
        ...(schedule.practiceLocationId
          ? [{ practiceLocationId: schedule.practiceLocationId }]
          : []),
        ...(schedule.associationId
          ? [{ associationId: schedule.associationId }]
          : []),
      ],
    },
    orderBy: { updatedAt: "desc" },
  });
  const candidates = generateCandidateSlots(input.date, schedule, new Date()).filter((slot) => {
    if (!hours) return true;
    const start = utcToIstParts(slot.startsAt).minuteOfDay;
    const end = start + Math.round((slot.endsAt.getTime() - slot.startsAt.getTime()) / 60_000);
    return start >= hours.startMinute! && end <= hours.endMinute!;
  });
  if (candidates.length === 0) {
    return {
      timezone: schedule.timezone,
      durationMin: schedule.durationMin,
      feePaise: schedule.feePaise,
      practiceLocationId: schedule.practiceLocationId,
      associationId: schedule.associationId,
      clinicBranchId: schedule.clinicBranchId,
      paymentMode,
      slots: [],
    };
  }

  const dayStart = candidates[0]!.startsAt;
  const dayEnd = candidates[candidates.length - 1]!.endsAt;
  const busy = await db.appointment.findMany({
    where: {
      doctorProfileId: doctor.id,
      status: { in: ACTIVE_STATUSES },
      startsAt: { lt: dayEnd },
      endsAt: { gt: dayStart },
      OR: [
        { status: { not: "HELD" } },
        { status: "HELD", expiresAt: { gt: new Date() } },
      ],
    },
    select: { startsAt: true, endsAt: true },
  });

  // A doctor on a short break: keep slots that start during the break off the page.
  const { activeBreak, breakHidesUntil } = await import("../engagement/breaks");
  const brk = activeBreak(doctor);
  const hideBefore = brk ? breakHidesUntil(brk) : null;
  const free = candidates.filter(
    (slot) =>
      !(hideBefore && slot.startsAt < hideBefore) &&
      !busy.some(
        (b) => slot.startsAt < b.endsAt && slot.endsAt > b.startsAt,
      ),
  );

  return {
    timezone: schedule.timezone,
    durationMin: schedule.durationMin,
    feePaise: schedule.feePaise,
    practiceLocationId: schedule.practiceLocationId,
    associationId: schedule.associationId,
    clinicBranchId: schedule.clinicBranchId,
    paymentMode,
    slots: free.map((s) => ({
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
      feePaise: schedule.feePaise,
    })),
  };
}

export function isExclusionConflict(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: string; meta?: { code?: string }; message?: string };
  if (e.code === "P2002") return true;
  const msg = String(e.message ?? "");
  return (
    msg.includes("appointment_no_overlap_per_doctor") ||
    msg.includes("exclusion") ||
    msg.includes("23P01")
  );
}

export async function createHold(
  db: PrismaClient,
  patientUserId: string,
  input: CreateHoldInput,
): Promise<AppointmentWithRelations> {
  const existing = await db.appointment.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: appointmentInclude,
  });
  if (existing) {
    if (existing.patientUserId !== patientUserId) {
      throw new AuthorizationError(
        "IDEMPOTENCY_CONFLICT",
        "Idempotency key belongs to another user.",
        409,
      );
    }
    return existing;
  }

  const doctor = await loadDoctorForBooking(db, input.doctorSlug);
  if (doctor.userId === patientUserId) {
    throw new AuthorizationError(
      "SELF_BOOKING_FORBIDDEN",
      "Doctors cannot book appointments with themselves.",
      400,
    );
  }
  await expireStaleHolds(db, doctor.id);

  let familyMemberId: string | null = null;
  if (input.familyMemberId) {
    const member = await assertFamilyMemberOwned(
      db,
      patientUserId,
      input.familyMemberId,
    );
    familyMemberId = member.id;
  }

  const modality = input.modality ?? "IN_PERSON";
  if (modality === "TELEMEDICINE") {
    if (!doctor.offersTelemedicine) {
      throw new AuthorizationError(
        "TELEMEDICINE_UNAVAILABLE",
        "This doctor does not offer video consults.",
        400,
      );
    }
    const allowed = await hasFeature(
      db,
      { kind: "doctor", doctorProfileId: doctor.id },
      "telemedicine",
    );
    if (!allowed) {
      throw new AuthorizationError(
        "PLAN_FEATURE_DISABLED",
        "Telemedicine is not enabled on this doctor's plan.",
        402,
      );
    }
  }
  // Home visit: the doctor must offer them and serve the patient's PIN code.
  const homeVisit =
    modality === "HOME_VISIT"
      ? checkHomeVisit(doctor, { visitAddress: input.visitAddress, visitPincode: input.visitPincode })
      : null;

  const schedule = await resolveSchedule(db, doctor, {
    locationId: input.practiceLocationId,
    associationId: input.associationId,
  });

  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(
    startsAt.getTime() + schedule.durationMin * 60_000,
  );
  const now = new Date();
  if (startsAt.getTime() < now.getTime() + schedule.noticeHours * 3600_000) {
    throw new AuthorizationError(
      "SLOT_TOO_SOON",
      "This slot is inside the booking notice window.",
      400,
    );
  }

  // Verify the start aligns to a generated free slot for that IST day.
  const ist = utcToIstParts(startsAt);
  const date = `${ist.year}-${String(ist.month).padStart(2, "0")}-${String(ist.day).padStart(2, "0")}`;
  const availability = await listAvailableSlots(db, {
    doctorSlug: input.doctorSlug,
    date,
    locationId: schedule.practiceLocationId ?? undefined,
    associationId: schedule.associationId ?? undefined,
  });
  const match = availability.slots.find(
    (s) => s.startsAt === startsAt.toISOString(),
  );
  if (!match) {
    throw new AuthorizationError(
      "SLOT_UNAVAILABLE",
      "Selected slot is no longer available.",
      409,
    );
  }

  // Free follow-up: a visit inside the doctor's window after a completed
  // visit or instant consult with the same patient costs nothing.
  const { freeFollowUpUntil } = await import("../instant-consult/service");
  const baseFeePaise = homeVisit ? homeVisit.feePaise : schedule.feePaise;
  // Follow-ups are free at the clinic or on video, not for a home visit.
  const freeUntil =
    (baseFeePaise ?? 0) > 0 && !homeVisit
      ? await freeFollowUpUntil(db, {
          doctorProfileId: doctor.id,
          patientUserId,
          familyMemberId,
          followUpFreeDays: doctor.followUpFreeDays,
        })
      : null;
  const feePaise = freeUntil && startsAt.getTime() <= freeUntil.getTime() ? 0 : baseFeePaise;

  const depositPaise = doctor.noShowDepositPaise ?? 0;
  // Payment mode (doctor's, or the clinic's when it sets one): online fees
  // make the visit PENDING payment; in-hand fees are collected at the visit.
  const { policyForVisit, collectOnline } = await import("./changes");
  const { getPaymentsAvailability } = await import("../payments/provider");
  const policy = await policyForVisit(db, {
    doctorProfileId: doctor.id,
    clinicBranchId: schedule.clinicBranchId,
    associationId: schedule.associationId,
  });
  const online =
    (feePaise ?? 0) > 0 &&
    collectOnline(policy.paymentMode, input.payMode, getPaymentsAvailability().available);
  // Only an online fee is collected through checkout; the no-show deposit is
  // recorded on the visit but not charged online, so it never blocks booking.
  const paymentStatus = online ? "PENDING" : "NOT_REQUIRED";

  try {
    const created = await db.$transaction(async (tx) => {
      const row = await tx.appointment.create({
        data: {
          doctorProfileId: doctor.id,
          patientUserId,
          familyMemberId,
          practiceLocationId: schedule.practiceLocationId,
          associationId: schedule.associationId,
          clinicBranchId: schedule.clinicBranchId,
          startsAt,
          endsAt,
          timezone: schedule.timezone,
          status: "HELD",
          source: "SLOT",
          modality,
          paymentStatus,
          feePaise,
          depositPaise,
          visitAddress: homeVisit?.visitAddress ?? null,
          visitPincode: homeVisit?.visitPincode ?? null,
          expiresAt: new Date(Date.now() + HOLD_TTL_MS),
          idempotencyKey: input.idempotencyKey,
          bookingChannel: input.channel ?? null,
          bookingChannelRef: input.channel ? input.channelRef || null : null,
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "HELD",
              actorId: patientUserId,
            },
          },
        },
        include: appointmentInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId: patientUserId,
          action: "appointment.held",
          entityType: "appointment",
          entityId: row.id,
          metadata: {
            startsAt: startsAt.toISOString(),
            depositPaise,
            ...(input.channel ? { channel: input.channel, channelRef: input.channelRef ?? null } : {}),
            ...(feePaise === 0 && freeUntil ? { freeFollowUp: true } : {}),
          },
        },
      });
      return row;
    });

    await enqueueHoldExpiry(
      created.id,
      HOLD_TTL_MS + HOLD_EXPIRY_JOB_BUFFER_MS,
    ).catch(() => false);

    return created;
  } catch (error) {
    if (isExclusionConflict(error)) {
      throw new AuthorizationError(
        "SLOT_UNAVAILABLE",
        "Selected slot was just taken.",
        409,
      );
    }
    throw error;
  }
}

export async function confirmHold(
  db: PrismaClient,
  patientUserId: string,
  appointmentId: string,
): Promise<AppointmentWithRelations> {
  await expireStaleHolds(db);

  const appointment = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: appointmentInclude,
  });
  if (!appointment) {
    throw new AuthorizationError(
      "APPOINTMENT_NOT_FOUND",
      "Appointment not found.",
      404,
    );
  }
  if (appointment.patientUserId !== patientUserId) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You cannot confirm another patient's hold.",
      403,
    );
  }
  if (appointment.status === "CONFIRMED") {
    return appointment;
  }
  if (appointment.status !== "HELD") {
    throw new AuthorizationError(
      "INVALID_STATE",
      `Cannot confirm appointment in status ${appointment.status}.`,
      409,
    );
  }
  if (appointment.expiresAt && appointment.expiresAt.getTime() < Date.now()) {
    await db.appointment.updateMany({
      where: { id: appointment.id, status: "HELD" },
      data: { status: "EXPIRED" },
    });
    throw new AuthorizationError(
      "HOLD_EXPIRED",
      "This hold has expired. Please pick another slot.",
      410,
    );
  }
  // A visit whose fee is paid online is confirmed by the payment itself
  // (markAppointmentPaidOrRefund), never by the patient skipping checkout.
  if (
    appointment.paymentStatus === "PENDING" &&
    (appointment.feePaise ?? 0) > 0
  ) {
    const { getPaymentsAvailability } = await import("../payments/provider");
    if (getPaymentsAvailability().available) {
      throw new AuthorizationError(
        "PAYMENT_REQUIRED",
        "Pay the consultation fee to confirm this visit.",
        402,
      );
    }
  }

  const confirmed = await db.$transaction(async (tx) => {
    // Claim the hold atomically: a second confirm, an expiry sweep or a
    // cancel that ran in between wins, and this one stops.
    const claimed = await tx.appointment.updateMany({
      where: {
        id: appointment.id,
        status: "HELD",
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      data: { status: "CONFIRMED" },
    });
    if (claimed.count !== 1) {
      throw new AuthorizationError(
        "HOLD_EXPIRED",
        "This hold is no longer available. Please pick another slot.",
        409,
      );
    }
    const updated = await tx.appointment.update({
      where: { id: appointment.id },
      data: {
        status: "CONFIRMED",
        expiresAt: null,
        confirmedAt: new Date(),
        statusHistory: {
          create: {
            fromStatus: "HELD",
            toStatus: "CONFIRMED",
            actorId: patientUserId,
          },
        },
      },
      include: appointmentInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: patientUserId,
        action: "appointment.confirmed",
        entityType: "appointment",
        entityId: appointment.id,
      },
    });
    return updated;
  });

  // Meter confirmed bookings (clinic association → clinic plan; else doctor).
  try {
    if (confirmed.associationId && confirmed.clinicBranchId) {
      const association = await db.clinicDoctorAssociation.findUnique({
        where: { id: confirmed.associationId },
      });
      if (association) {
        await recordUsage(
          db,
          { kind: "clinic", clinicId: association.clinicId },
          "max_monthly_bookings",
          1,
          { appointmentId: confirmed.id },
        );
      }
    } else {
      await recordUsage(
        db,
        { kind: "doctor", doctorProfileId: confirmed.doctorProfileId },
        "max_monthly_bookings",
        1,
        { appointmentId: confirmed.id },
      );
    }
  } catch {
    // Entitlement overage after confirm is logged via audit; do not roll back
    // a successfully exclusion-guarded booking (downgrade rule: preserve data).
    await db.auditLog.create({
      data: {
        actorId: patientUserId,
        action: "appointment.usage_meter_failed",
        entityType: "appointment",
        entityId: confirmed.id,
      },
    });
  }

  await notifyAppointmentConfirmed(db, confirmed);
  const { emitAppointmentEvent } = await import("../webhooks/service");
  await emitAppointmentEvent(db, "appointment.confirmed", confirmed).catch(
    () => undefined,
  );
  return confirmed;
}

export async function cancelAppointment(
  db: PrismaClient,
  actorUserId: string,
  appointmentId: string,
  reason?: string,
  opts: { by?: "patient" | "doctor" | "clinic" | "admin" } = {},
): Promise<AppointmentWithRelations> {
  const appointment = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: appointmentInclude,
  });
  if (!appointment) {
    throw new AuthorizationError(
      "APPOINTMENT_NOT_FOUND",
      "Appointment not found.",
      404,
    );
  }

  const doctorOwner = await db.doctorProfile.findUnique({
    where: { id: appointment.doctorProfileId },
    select: { userId: true },
  });
  const isPatient = appointment.patientUserId === actorUserId;
  const isDoctor = doctorOwner?.userId === actorUserId;
  // `opts.by` means the caller (cancelVisit) already checked who may act.
  if (!opts.by && !isPatient && !isDoctor) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You cannot cancel this appointment.",
      403,
    );
  }
  if (
    appointment.status !== "HELD" &&
    appointment.status !== "CONFIRMED" &&
    appointment.status !== "PENDING_CONFIRMATION" &&
    appointment.status !== "CHECKED_IN"
  ) {
    throw new AuthorizationError(
      "INVALID_STATE",
      `Cannot cancel appointment in status ${appointment.status}.`,
      409,
    );
  }

  const priorStatus = appointment.status;
  const doctorPolicy = await db.doctorProfile.findUnique({
    where: { id: appointment.doctorProfileId },
    select: { cancellationFeePaise: true },
  });
  const hoursUntil =
    (appointment.startsAt.getTime() - Date.now()) / 3600_000;
  const by = opts.by ?? (isPatient ? "patient" : "doctor");
  // The flat late fee applies to pay-at-clinic visits; prepaid visits get a
  // partial refund instead (see cancelVisit).
  const applyFee =
    by === "patient" &&
    appointment.paymentStatus !== "PAID" &&
    priorStatus === "CONFIRMED" &&
    hoursUntil < 24 &&
    (doctorPolicy?.cancellationFeePaise ?? 0) > 0;
  const cancellationFeePaise = applyFee
    ? (doctorPolicy?.cancellationFeePaise ?? 0)
    : 0;

  const updated = await db.$transaction(async (tx) => {
    // Claim the cancel atomically: when two cancels race, only one wins, so a
    // refund can never run twice for the same visit.
    const claimed = await tx.appointment.updateMany({
      where: { id: appointment.id, status: priorStatus },
      data: { status: "CANCELLED" },
    });
    if (claimed.count !== 1) {
      throw new AuthorizationError(
        "ALREADY_CHANGED",
        "This visit was just changed. Refresh and try again.",
        409,
      );
    }
    const row = await tx.appointment.update({
      where: { id: appointment.id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancellationReason: reason,
        cancellationFeePaise,
        cancelledBy: by,
        expiresAt: null,
        statusHistory: {
          create: {
            fromStatus: appointment.status,
            toStatus: "CANCELLED",
            actorId: actorUserId,
            metadata: reason
              ? { reason, cancellationFeePaise }
              : { cancellationFeePaise },
          },
        },
      },
      include: appointmentInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: actorUserId,
        action: "appointment.cancelled",
        entityType: "appointment",
        entityId: appointment.id,
        metadata: { cancellationFeePaise },
      },
    });
    return row;
  });

  if (priorStatus === "CONFIRMED" || priorStatus === "CHECKED_IN") {
    await notifyAppointmentCancelled(db, updated, reason);
    const { notifyWaitlistForFreedSlot } = await import("../waitlist/service");
    await notifyWaitlistForFreedSlot(db, updated).catch(() => undefined);
  }
  const { emitAppointmentEvent } = await import("../webhooks/service");
  await emitAppointmentEvent(db, "appointment.cancelled", updated, {
    reason: reason ?? null,
    priorStatus,
  }).catch(() => undefined);
  return updated;
}

export async function getAppointmentForPatient(
  db: PrismaClient,
  patientUserId: string,
  appointmentId: string,
): Promise<AppointmentWithRelations> {
  await expireStaleHolds(db);
  const appointment = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: appointmentInclude,
  });
  if (!appointment || appointment.patientUserId !== patientUserId) {
    throw new AuthorizationError(
      "APPOINTMENT_NOT_FOUND",
      "Appointment not found.",
      404,
    );
  }
  return appointment;
}

/**
 * Patient reschedule (API v1). Moves the visit in place so payment and
 * history stay with it; the policy checks live in `rescheduleVisit`.
 */
export async function rescheduleAppointment(
  db: PrismaClient,
  patientUserId: string,
  appointmentId: string,
  input: RescheduleAppointmentInput,
): Promise<AppointmentWithRelations> {
  await getAppointmentForPatient(db, patientUserId, appointmentId);
  const { rescheduleVisit } = await import("./changes");
  const { appointment } = await rescheduleVisit(db, patientUserId, appointmentId, {
    startsAt: input.startsAt,
    reason: input.reason,
  });
  return appointment;
}

export async function listDoctorAppointments(
  db: PrismaClient,
  doctorUserId: string,
  opts: { modality?: "IN_PERSON" | "TELEMEDICINE"; take?: number } = {},
) {
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
  });
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  }
  await expireStaleHolds(db, doctor.id);
  return db.appointment.findMany({
    where: {
      doctorProfileId: doctor.id,
      ...(opts.modality ? { modality: opts.modality } : {}),
    },
    include: appointmentInclude,
    orderBy: { startsAt: opts.modality ? "desc" : "asc" },
    ...(opts.take != null ? { take: opts.take } : {}),
  });
}

/** Clinic-scoped telemedicine bookings across all branches the member can see. */
export async function listClinicTelemedicineAppointments(
  db: PrismaClient,
  clinicUserId: string,
  opts: { take?: number } = {},
) {
  const membership = await db.clinicMembership.findFirst({
    where: { userId: clinicUserId },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) {
    throw new AuthorizationError(
      "CLINIC_NOT_FOUND",
      "Clinic membership not found.",
      404,
    );
  }
  const branches = await db.clinicBranch.findMany({
    where: { clinicId: membership.clinicId },
    select: { id: true },
  });
  if (branches.length === 0) return [];

  await expireStaleHolds(db);
  return db.appointment.findMany({
    where: {
      modality: "TELEMEDICINE",
      clinicBranchId: { in: branches.map((b) => b.id) },
    },
    include: appointmentInclude,
    orderBy: { startsAt: "desc" },
    take: opts.take ?? 100,
  });
}

export async function listPatientAppointments(
  db: PrismaClient,
  patientUserId: string,
  opts: { modality?: "IN_PERSON" | "TELEMEDICINE"; take?: number } = {},
) {
  await expireStaleHolds(db);
  return db.appointment.findMany({
    where: {
      patientUserId,
      ...(opts.modality ? { modality: opts.modality } : {}),
    },
    include: appointmentInclude,
    orderBy: { startsAt: opts.modality ? "desc" : "asc" },
    ...(opts.take != null ? { take: opts.take } : {}),
  });
}

export function toAppointmentDto(row: AppointmentWithRelations) {
  return {
    id: row.id,
    status: row.status,
    source: row.source,
    bookingChannel: row.bookingChannel,
    modality: row.modality,
    paymentStatus: row.paymentStatus,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    timezone: row.timezone,
    feePaise: row.feePaise,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    confirmedAt: row.confirmedAt?.toISOString() ?? null,
    /** Patient tapped "I'll be there" on the day-before reminder. */
    patientConfirmedAt: row.patientConfirmedAt?.toISOString() ?? null,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    cancellationReason: row.cancellationReason,
    idempotencyKey: row.idempotencyKey,
    tokenNumber: row.tokenNumber,
    queueDate: row.queueDate
      ? row.queueDate.toISOString().slice(0, 10)
      : null,
    checkedInAt: row.checkedInAt?.toISOString() ?? null,
    completedAt: row.completedAt?.toISOString() ?? null,
    videoRoomId: row.videoRoomId,
    videoJoinUrl: row.videoJoinUrl,
    videoProvider: row.videoProvider,
    videoStartedAt: row.videoStartedAt?.toISOString() ?? null,
    visitAddress: row.visitAddress,
    visitPincode: row.visitPincode,
    doctor: row.doctor,
    patient: row.patient,
    familyMember: row.familyMember,
    practiceLocation: row.practiceLocation,
    clinicBranch: row.clinicBranch,
    practiceLocationId: row.practiceLocationId,
    associationId: row.associationId,
    clinicBranchId: row.clinicBranchId,
    familyMemberId: row.familyMemberId,
  };
}

export function newIdempotencyKey(): string {
  return randomUUID();
}
