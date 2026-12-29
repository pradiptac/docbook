import { createHash, randomUUID } from "node:crypto";
import type {
  AppointmentStatus,
  Prisma,
  PrismaClient,
} from "@docbook/database";
import type { CreateWalkInInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { canActForDoctor } from "../doctors/assistants";
import { provisionNewUser } from "../users/provision";
import {
  ACTIVE_QUEUE_STATUSES,
  appointmentInclude,
  type AppointmentWithRelations,
  expireStaleHolds,
  isExclusionConflict,
  toAppointmentDto,
} from "./service";
import {
  istWallToUtc,
  parseIsoDate,
  utcToIstParts,
} from "./time";

export type QueueAction =
  | "check_in"
  | "start_consult"
  | "complete"
  | "no_show";

const QUEUE_BOARD_STATUSES: AppointmentStatus[] = [
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
  "NO_SHOW",
];

function istDayBounds(date: string): { start: Date; end: Date; queueDate: Date } {
  const { year, month, day } = parseIsoDate(date);
  const start = istWallToUtc(year, month, day, 0);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  // Date-only for Prisma @db.Date — UTC midnight of calendar day
  const queueDate = new Date(Date.UTC(year, month - 1, day));
  return { start, end, queueDate };
}

export function todayIstDateString(now = new Date()): string {
  const p = utcToIstParts(now);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/**
 * Next OPD token for a doctor on an IST queue day.
 * Scoped to doctor + day only so walk-ins and branch bookings share one
 * sequence on the day board (avoids duplicate #1 / #2 across locations).
 */
async function nextTokenNumber(
  tx: Prisma.TransactionClient,
  input: {
    doctorProfileId: string;
    queueDate: Date;
    clinicBranchId?: string | null;
    practiceLocationId?: string | null;
  },
): Promise<number> {
  // Serialise token numbers per doctor and day: two desks checking patients
  // in at once must not both read the same "latest" and hand out one number twice.
  const lockKey = `token:${input.doctorProfileId}:${input.queueDate.toISOString().slice(0, 10)}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
  const latest = await tx.appointment.findFirst({
    where: {
      doctorProfileId: input.doctorProfileId,
      queueDate: input.queueDate,
      tokenNumber: { not: null },
    },
    orderBy: { tokenNumber: "desc" },
    select: { tokenNumber: true },
  });
  return (latest?.tokenNumber ?? 0) + 1;
}

async function assertDoctorActor(
  db: PrismaClient,
  actorUserId: string,
  doctorProfileId: string,
) {
  const doctor = await db.doctorProfile.findUnique({
    where: { id: doctorProfileId },
    select: { id: true, userId: true },
  });
  if (!doctor) {
    throw new AuthorizationError("FORBIDDEN", "Only the doctor can manage this practice queue.", 403);
  }
  if (doctor.userId !== actorUserId && !(await canActForDoctor(db, actorUserId, doctor.id, "queue"))) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "Only the doctor or their assistant can manage this practice queue.",
      403,
    );
  }
  return doctor;
}

async function assertClinicBranchActor(
  db: PrismaClient,
  actorUserId: string,
  clinicBranchId: string,
) {
  const branch = await db.clinicBranch.findUnique({
    where: { id: clinicBranchId },
    select: { id: true, clinicId: true, name: true },
  });
  if (!branch) {
    throw new AuthorizationError(
      "BRANCH_NOT_FOUND",
      "Clinic branch not found.",
      404,
    );
  }
  const membership = await db.clinicMembership.findUnique({
    where: {
      clinicId_userId: { clinicId: branch.clinicId, userId: actorUserId },
    },
  });
  if (!membership) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You are not a member of this clinic.",
      403,
    );
  }
  if (membership.role !== "OWNER" && !membership.permissions.includes("queue:manage")) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "Missing clinic permission: queue:manage",
      403,
    );
  }
  return { branch, membership };
}

async function assertCanManageAppointment(
  db: PrismaClient,
  actorUserId: string,
  appointment: {
    doctorProfileId: string;
    clinicBranchId: string | null;
    practiceLocationId: string | null;
  },
) {
  const doctor = await db.doctorProfile.findUnique({
    where: { id: appointment.doctorProfileId },
    select: { userId: true },
  });
  if (doctor?.userId === actorUserId) return { as: "doctor" as const };
  if (await canActForDoctor(db, actorUserId, appointment.doctorProfileId, "queue")) {
    return { as: "assistant" as const };
  }

  if (appointment.clinicBranchId) {
    await assertClinicBranchActor(db, actorUserId, appointment.clinicBranchId);
    return { as: "clinic" as const };
  }

  throw new AuthorizationError(
    "FORBIDDEN",
    "You cannot manage this appointment queue.",
    403,
  );
}

/** True when the patient booked this doctor themselves at least once. */
async function patientKnowsDoctor(
  db: PrismaClient,
  patientUserId: string,
  doctorProfileId: string,
): Promise<boolean> {
  const visit = await db.appointment.findFirst({
    where: { patientUserId, doctorProfileId, source: "SLOT" },
    select: { id: true },
  });
  return Boolean(visit);
}

/**
 * Desk staff can attach a walk-in to an existing account only when that
 * patient has booked this doctor before. Otherwise a fresh desk record is
 * made, so typing someone's email or phone never opens their health file.
 */
export async function resolveOrCreatePatient(
  db: PrismaClient,
  input: CreateWalkInInput,
  actorUserId: string,
  doctorProfileId: string,
): Promise<string> {
  if (input.patientUserId) {
    const user = await db.user.findUnique({
      where: { id: input.patientUserId },
      select: { id: true },
    });
    if (!user || !(await patientKnowsDoctor(db, user.id, doctorProfileId))) {
      throw new AuthorizationError(
        "PATIENT_NOT_FOUND",
        "Patient not found among this doctor's patients.",
        404,
      );
    }
    return user.id;
  }

  let emailTaken = false;
  let phoneTaken = false;
  if (input.patientEmail) {
    const byEmail = await db.user.findFirst({
      where: { email: input.patientEmail.toLowerCase() },
      select: { id: true },
    });
    if (byEmail) {
      if (await patientKnowsDoctor(db, byEmail.id, doctorProfileId)) return byEmail.id;
      emailTaken = true;
    }
  }

  if (input.patientPhone) {
    const phone = input.patientPhone.replace(/\s+/g, "");
    const byPhone = await db.user.findFirst({
      where: { phone },
      select: { id: true },
    });
    if (byPhone) {
      if (await patientKnowsDoctor(db, byPhone.id, doctorProfileId)) return byPhone.id;
      phoneTaken = true;
    }
  }

  if (!input.patientName?.trim()) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Enter the patient's name.",
      400,
    );
  }
  if (emailTaken || phoneTaken) {
    // Someone else's account uses these details: keep the desk record apart.
    const id = randomUUID().replace(/-/g, "").slice(0, 24);
    const email = `walkin.${id}@patients.local`;
    await db.user.create({
      data: { id, name: input.patientName.trim(), email, emailVerified: false, phone: null },
    });
    await provisionNewUser(db, { id, email, name: input.patientName.trim() });
    await db.auditLog.create({
      data: {
        actorId: actorUserId,
        action: "patient.desk_created",
        entityType: "user",
        entityId: id,
        metadata: { source: "walk_in", separateFromExistingAccount: true },
      },
    });
    return id;
  }

  const name = input.patientName!.trim();
  const phone = input.patientPhone?.replace(/\s+/g, "") ?? null;
  const email =
    input.patientEmail?.toLowerCase() ??
    (phone
      ? `walkin.${phone.replace(/\D/g, "")}@patients.local`
      : `walkin.${randomUUID().slice(0, 8)}@patients.local`);

  const id = createHash("sha256")
    .update(`walkin:${email}`)
    .digest("hex")
    .slice(0, 24);

  const existing = await db.user.findUnique({ where: { id } });
  if (existing) return existing.id;

  await db.user.create({
    data: {
      id,
      name,
      email,
      emailVerified: false,
      phone,
    },
  });
  await provisionNewUser(db, { id, email, name });
  await db.auditLog.create({
    data: {
      actorId: actorUserId,
      action: "patient.desk_created",
      entityType: "user",
      entityId: id,
      metadata: { email, phone, source: "walk_in" },
    },
  });
  return id;
}

async function findWalkInStart(
  db: PrismaClient,
  doctorProfileId: string,
  durationMin: number,
  now: Date,
): Promise<{ startsAt: Date; endsAt: Date }> {
  // Round up to next minute
  const startsAt = new Date(Math.ceil(now.getTime() / 60_000) * 60_000);
  let candidateStart = startsAt;
  for (let i = 0; i < 48; i++) {
    const endsAt = new Date(candidateStart.getTime() + durationMin * 60_000);
    const conflict = await db.appointment.findFirst({
      where: {
        doctorProfileId,
        status: { in: ACTIVE_QUEUE_STATUSES },
        startsAt: { lt: endsAt },
        endsAt: { gt: candidateStart },
        OR: [
          { status: { not: "HELD" } },
          { status: "HELD", expiresAt: { gt: now } },
        ],
      },
      select: { endsAt: true },
      orderBy: { endsAt: "desc" },
    });
    if (!conflict) {
      return { startsAt: candidateStart, endsAt };
    }
    candidateStart = new Date(
      Math.max(conflict.endsAt.getTime(), candidateStart.getTime() + 60_000),
    );
  }
  throw new AuthorizationError(
    "QUEUE_FULL",
    "No free window for a walk-in right now.",
    409,
  );
}

export async function listDoctorDayQueue(
  db: PrismaClient,
  doctorUserId: string,
  opts: { date?: string; practiceLocationId?: string; branchId?: string } = {},
): Promise<AppointmentWithRelations[]> {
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
  const date = opts.date ?? todayIstDateString();
  const { start, end } = istDayBounds(date);

  return db.appointment.findMany({
    where: {
      doctorProfileId: doctor.id,
      startsAt: { gte: start, lt: end },
      status: { in: QUEUE_BOARD_STATUSES },
      ...(opts.practiceLocationId
        ? { practiceLocationId: opts.practiceLocationId }
        : {}),
      ...(opts.branchId ? { clinicBranchId: opts.branchId } : {}),
    },
    include: appointmentInclude,
    orderBy: [{ tokenNumber: "asc" }, { startsAt: "asc" }],
  });
}

/** Branches + walk-in targets for clinic OPD consoles (web/mobile). */
export async function getClinicOpdContext(
  db: PrismaClient,
  clinicUserId: string,
  opts: { branchId?: string } = {},
) {
  const membership = await db.clinicMembership.findFirst({
    where: { userId: clinicUserId },
    include: {
      clinic: {
        select: {
          id: true,
          name: true,
          slug: true,
          branches: {
            where: { isActive: true },
            orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
            select: {
              id: true,
              name: true,
              city: true,
              state: true,
              isPrimary: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) {
    throw new AuthorizationError(
      "CLINIC_NOT_FOUND",
      "Clinic membership not found.",
      404,
    );
  }

  const associations = await db.clinicDoctorAssociation.findMany({
    where: {
      clinicId: membership.clinicId,
      status: "ACTIVE",
      ...(opts.branchId ? { clinicBranchId: opts.branchId } : {}),
    },
    include: {
      doctor: { select: { id: true, displayName: true, slug: true } },
      branch: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return {
    clinic: {
      id: membership.clinic.id,
      name: membership.clinic.name,
      slug: membership.clinic.slug,
    },
    membershipRole: membership.role,
    branches: membership.clinic.branches,
    walkInTargets: associations.map((a) => ({
      kind: "association" as const,
      id: a.id,
      doctorProfileId: a.doctorProfileId,
      label: `${a.doctor.displayName ?? a.doctor.slug} · ${a.branch.name}`,
    })),
  };
}

export async function listClinicDayQueue(
  db: PrismaClient,
  clinicUserId: string,
  opts: { date?: string; branchId?: string } = {},
): Promise<AppointmentWithRelations[]> {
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

  const date = opts.date ?? todayIstDateString();
  const { start, end } = istDayBounds(date);

  const branchFilter = opts.branchId
    ? { id: opts.branchId, clinicId: membership.clinicId }
    : { clinicId: membership.clinicId };

  const branches = await db.clinicBranch.findMany({
    where: branchFilter,
    select: { id: true },
  });
  if (branches.length === 0) {
    throw new AuthorizationError(
      "BRANCH_NOT_FOUND",
      "Clinic branch not found.",
      404,
    );
  }

  await expireStaleHolds(db);

  return db.appointment.findMany({
    where: {
      clinicBranchId: { in: branches.map((b) => b.id) },
      startsAt: { gte: start, lt: end },
      status: { in: QUEUE_BOARD_STATUSES },
    },
    include: appointmentInclude,
    orderBy: [{ tokenNumber: "asc" }, { startsAt: "asc" }],
  });
}

export async function createWalkIn(
  db: PrismaClient,
  actorUserId: string,
  input: CreateWalkInInput,
): Promise<AppointmentWithRelations> {
  const doctor = await db.doctorProfile.findUnique({
    where: { id: input.doctorProfileId },
    select: {
      id: true,
      userId: true,
      consultationFeePaise: true,
      appointmentDurationMin: true,
      verificationStatus: true,
    },
  });
  if (!doctor || doctor.verificationStatus !== "APPROVED") {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor is not available for walk-ins.",
      404,
    );
  }

  let associationId: string | null = null;
  let clinicBranchId: string | null = null;
  let practiceLocationId: string | null = null;
  let durationMin = doctor.appointmentDurationMin ?? 30;
  let feePaise = doctor.consultationFeePaise;

  if (input.associationId) {
    const association = await db.clinicDoctorAssociation.findUnique({
      where: { id: input.associationId },
      include: {
        permissions: true,
        schedules: { where: { isActive: true }, take: 1 },
      },
    });
    if (
      !association ||
      association.status !== "ACTIVE" ||
      association.doctorProfileId !== doctor.id
    ) {
      throw new AuthorizationError(
        "ASSOCIATION_NOT_FOUND",
        "Active doctor–clinic association required.",
        404,
      );
    }
    if (!association.permissions?.canReceiveBookings) {
      throw new AuthorizationError(
        "FORBIDDEN",
        "This association cannot receive bookings.",
        403,
      );
    }
    await assertClinicBranchActor(
      db,
      actorUserId,
      association.clinicBranchId,
    );
    associationId = association.id;
    clinicBranchId = association.clinicBranchId;
    const schedule = association.schedules[0];
    if (schedule) {
      durationMin = schedule.slotDurationMin;
    }
  } else if (input.practiceLocationId) {
    await assertDoctorActor(db, actorUserId, doctor.id);
    const location = await db.doctorPracticeLocation.findFirst({
      where: {
        id: input.practiceLocationId,
        doctorProfileId: doctor.id,
      },
    });
    if (!location) {
      throw new AuthorizationError(
        "LOCATION_NOT_FOUND",
        "Practice location not found.",
        404,
      );
    }
    practiceLocationId = location.id;
  } else {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Provide associationId or practiceLocationId.",
      400,
    );
  }

  // Replay only after the actor has been checked against this doctor and
  // place, and only for a walk-in at the same doctor.
  const existing = await db.appointment.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: appointmentInclude,
  });
  if (existing) {
    if (existing.doctorProfileId !== doctor.id || existing.source !== "WALK_IN") {
      throw new AuthorizationError(
        "IDEMPOTENCY_CONFLICT",
        "This request key was already used for another visit.",
        409,
      );
    }
    return existing;
  }

  const patientUserId = await resolveOrCreatePatient(db, input, actorUserId, doctor.id);
  const { startsAt, endsAt } = await findWalkInStart(
    db,
    doctor.id,
    durationMin,
    new Date(),
  );
  const ist = utcToIstParts(startsAt);
  const queueDate = new Date(Date.UTC(ist.year, ist.month - 1, ist.day));

  try {
    return await db.$transaction(async (tx) => {
      const tokenNumber = await nextTokenNumber(tx, {
        doctorProfileId: doctor.id,
        queueDate,
        clinicBranchId,
        practiceLocationId,
      });
      const row = await tx.appointment.create({
        data: {
          doctorProfileId: doctor.id,
          patientUserId,
          practiceLocationId,
          associationId,
          clinicBranchId,
          startsAt,
          endsAt,
          timezone: "Asia/Kolkata",
          status: "CHECKED_IN",
          source: "WALK_IN",
          paymentStatus: "NOT_REQUIRED",
          feePaise,
          expiresAt: null,
          idempotencyKey: input.idempotencyKey,
          tokenNumber,
          queueDate,
          checkedInAt: new Date(),
          confirmedAt: new Date(),
          statusHistory: {
            create: [
              {
                fromStatus: null,
                toStatus: "CONFIRMED",
                actorId: actorUserId,
                metadata: { source: "WALK_IN" },
              },
              {
                fromStatus: "CONFIRMED",
                toStatus: "CHECKED_IN",
                actorId: actorUserId,
                metadata: { tokenNumber },
              },
            ],
          },
        },
        include: appointmentInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId: actorUserId,
          action: "appointment.walk_in",
          entityType: "appointment",
          entityId: row.id,
          metadata: { tokenNumber, source: "WALK_IN" },
        },
      });
      return row;
    });
  } catch (error) {
    if (isExclusionConflict(error)) {
      throw new AuthorizationError(
        "SLOT_UNAVAILABLE",
        "Could not place walk-in without overlapping another visit.",
        409,
      );
    }
    throw error;
  }
}

export async function transitionQueueAppointment(
  db: PrismaClient,
  actorUserId: string,
  appointmentId: string,
  action: QueueAction,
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

  await assertCanManageAppointment(db, actorUserId, appointment);

  const now = new Date();
  // Once its time is over, staff may record a visit straight away as attended.
  const over = appointment.endsAt.getTime() <= now.getTime();
  const transitions: Record<
    QueueAction,
    { from: AppointmentStatus[]; to: AppointmentStatus }
  > = {
    check_in: { from: ["CONFIRMED"], to: "CHECKED_IN" },
    start_consult: {
      from:
        // Video and home visits have no front-desk check-in.
        appointment.modality !== "IN_PERSON"
          ? ["CONFIRMED", "CHECKED_IN"]
          : ["CHECKED_IN"],
      to: "IN_CONSULTATION",
    },
    complete: {
      from: over ? ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] : ["IN_CONSULTATION"],
      to: "COMPLETED",
    },
    no_show: { from: ["CONFIRMED", "CHECKED_IN"], to: "NO_SHOW" },
  };

  const rule = transitions[action];
  if (!rule.from.includes(appointment.status)) {
    throw new AuthorizationError(
      "INVALID_STATE",
      `Cannot ${action} appointment in status ${appointment.status}.`,
      409,
    );
  }

  const apptDay = todayIstDateString(appointment.startsAt);
  const today = todayIstDateString(now);
  if (action === "check_in" || action === "no_show") {
    // A missed visit can also be marked after its day, so none stays open for ever.
    if (action === "check_in" ? apptDay !== today : apptDay > today) {
      throw new AuthorizationError(
        "QUEUE_WRONG_DAY",
        "Check-in is only allowed on the visit date, and no-show not before it.",
        400,
      );
    }
  }
  if (action === "no_show" && appointment.startsAt.getTime() > now.getTime()) {
    throw new AuthorizationError(
      "NO_SHOW_TOO_EARLY",
      "Cannot mark no-show before the appointment start time.",
      400,
    );
  }

  const result = await db.$transaction(async (tx) => {
    // Claim the transition: if another desk moved this visit meanwhile
    // (e.g. two "call next" clicks), stop instead of applying it twice.
    const claimed = await tx.appointment.updateMany({
      where: { id: appointment.id, status: appointment.status },
      data: { updatedAt: new Date() },
    });
    if (claimed.count !== 1) {
      throw new AuthorizationError(
        "ALREADY_CHANGED",
        "This visit was just updated. Refresh the queue.",
        409,
      );
    }
    let tokenNumber = appointment.tokenNumber;
    let queueDate = appointment.queueDate;
    let checkedInAt = appointment.checkedInAt;
    let completedAt = appointment.completedAt;

    if (action === "check_in") {
      checkedInAt = new Date();
      if (tokenNumber == null) {
        const ist = utcToIstParts(appointment.startsAt);
        queueDate = new Date(Date.UTC(ist.year, ist.month - 1, ist.day));
        tokenNumber = await nextTokenNumber(tx, {
          doctorProfileId: appointment.doctorProfileId,
          queueDate,
          clinicBranchId: appointment.clinicBranchId,
          practiceLocationId: appointment.practiceLocationId,
        });
      }
    }
    if (action === "complete") {
      // Marked on a later day: the visit itself ended back then.
      completedAt = apptDay < today ? appointment.endsAt : new Date();
    }

    const updated = await tx.appointment.update({
      where: { id: appointment.id },
      data: {
        status: rule.to,
        tokenNumber,
        queueDate,
        checkedInAt,
        completedAt,
        statusHistory: {
          create: {
            fromStatus: appointment.status,
            toStatus: rule.to,
            actorId: actorUserId,
            metadata: tokenNumber != null ? { tokenNumber } : undefined,
          },
        },
      },
      include: appointmentInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: actorUserId,
        action: `appointment.${action}`,
        entityType: "appointment",
        entityId: appointment.id,
        metadata: { to: rule.to, tokenNumber },
      },
    });
    return updated;
  });

  const { emitAppointmentEvent } = await import("../webhooks/service");
  await emitAppointmentEvent(db, "appointment.queue_updated", result, {
    action,
  }).catch(() => undefined);
  // Plan G1: tell the next patients their turn is close (once per visit).
  const { notifyQueueNear } = await import("../engagement/live-queue");
  await notifyQueueNear(db, result.doctorProfileId).catch(() => undefined);
  if (action === "complete") {
    // A friend's first completed paid visit earns both sides their referral credit.
    const { maybeRewardReferral } = await import("../offers/referrals");
    await maybeRewardReferral(db, result.patientUserId).catch(() => undefined);
  }
  return result;
}

export function toQueueAppointmentDto(row: AppointmentWithRelations) {
  return {
    ...toAppointmentDto(row),
    source: row.source,
    tokenNumber: row.tokenNumber,
    queueDate: row.queueDate
      ? row.queueDate.toISOString().slice(0, 10)
      : null,
    checkedInAt: row.checkedInAt?.toISOString() ?? null,
    completedAt: row.completedAt?.toISOString() ?? null,
    patient: row.patient,
    /** Set when the visit is for a family member of the booking account. */
    familyMemberId: row.familyMemberId,
  };
}

/** Test helper — next token math without DB side effects beyond queries. */
export const __queueTest = { nextTokenNumber, istDayBounds, todayIstDateString };
