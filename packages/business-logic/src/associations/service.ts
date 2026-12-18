import { createHash, randomBytes } from "node:crypto";
import type {
  AssociationStatus,
  Prisma,
  PrismaClient,
} from "@docbook/database";
import type {
  AssociationPermissionsInput,
  ClinicInviteDoctorInput,
  DoctorRequestAssociationInput,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "../clinics/service";
import { getDoctorByUserId } from "../doctors/service";
import { assertWithinLimit } from "../subscriptions/service";

const OPEN_STATUSES: AssociationStatus[] = ["INVITED", "REQUESTED", "ACTIVE"];

const associationInclude = {
  permissions: true,
  clinic: { select: { id: true, name: true, slug: true } },
  branch: {
    select: {
      id: true,
      name: true,
      slug: true,
      city: true,
      state: true,
      clinicId: true,
    },
  },
  doctor: {
    select: {
      id: true,
      slug: true,
      displayName: true,
      userId: true,
      verificationStatus: true,
    },
  },
} satisfies Prisma.ClinicDoctorAssociationInclude;

export type AssociationWithRelations = Prisma.ClinicDoctorAssociationGetPayload<{
  include: typeof associationInclude;
}>;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function mintInviteToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString("hex");
  return { token, hash: hashToken(token) };
}

async function expireIfNeeded(
  db: PrismaClient,
  association: AssociationWithRelations,
): Promise<AssociationWithRelations> {
  if (
    (association.status === "INVITED" || association.status === "REQUESTED") &&
    association.expiresAt &&
    association.expiresAt.getTime() < Date.now()
  ) {
    return db.clinicDoctorAssociation.update({
      where: { id: association.id },
      data: {
        status: "EXPIRED",
        inviteTokenHash: null,
        endedAt: new Date(),
      },
      include: associationInclude,
    });
  }
  return association;
}

async function findOpenAssociation(
  db: PrismaClient,
  doctorProfileId: string,
  clinicBranchId: string,
) {
  return db.clinicDoctorAssociation.findFirst({
    where: {
      doctorProfileId,
      clinicBranchId,
      status: { in: OPEN_STATUSES },
    },
    include: associationInclude,
  });
}

export async function listClinicAssociations(
  db: PrismaClient,
  ownerUserId: string,
): Promise<AssociationWithRelations[]> {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const rows = await db.clinicDoctorAssociation.findMany({
    where: { clinicId: clinic.id },
    include: associationInclude,
    orderBy: { createdAt: "desc" },
  });
  return Promise.all(rows.map((row) => expireIfNeeded(db, row)));
}

export async function listDoctorAssociations(
  db: PrismaClient,
  userId: string,
): Promise<AssociationWithRelations[]> {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  const rows = await db.clinicDoctorAssociation.findMany({
    where: { doctorProfileId: doctor.id },
    include: associationInclude,
    orderBy: { createdAt: "desc" },
  });
  return Promise.all(rows.map((row) => expireIfNeeded(db, row)));
}

export async function clinicInviteDoctor(
  db: PrismaClient,
  ownerUserId: string,
  input: ClinicInviteDoctorInput,
): Promise<{ association: AssociationWithRelations; inviteToken: string }> {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const branch = clinic.branches.find((b) => b.id === input.clinicBranchId);
  if (!branch || !branch.isActive) {
    throw new AuthorizationError(
      "BRANCH_NOT_FOUND",
      "Branch not found on your clinic.",
      404,
    );
  }

  const doctor = await db.doctorProfile.findUnique({
    where: { slug: input.doctorSlug },
  });
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "No doctor found with that slug.",
      404,
    );
  }
  if (doctor.verificationStatus === "SUSPENDED") {
    throw new AuthorizationError(
      "DOCTOR_SUSPENDED",
      "Cannot invite a suspended doctor.",
      400,
    );
  }

  const existing = await findOpenAssociation(db, doctor.id, branch.id);
  if (existing) {
    throw new AuthorizationError(
      "ASSOCIATION_DUPLICATE",
      `An open association already exists (${existing.status}).`,
      409,
    );
  }

  const clinicOpenCount = await db.clinicDoctorAssociation.count({
    where: { clinicId: clinic.id, status: { in: OPEN_STATUSES } },
  });
  await assertWithinLimit(
    db,
    { kind: "clinic", clinicId: clinic.id },
    "max_doctors",
    clinicOpenCount + 1,
  );

  const doctorOpenCount = await db.clinicDoctorAssociation.count({
    where: { doctorProfileId: doctor.id, status: { in: OPEN_STATUSES } },
  });
  await assertWithinLimit(
    db,
    { kind: "doctor", doctorProfileId: doctor.id },
    "max_clinic_associations",
    doctorOpenCount + 1,
  );

  const expiresInDays = input.expiresInDays ?? 7;
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
  const { token, hash } = mintInviteToken();

  try {
    const association = await db.$transaction(async (tx) => {
      const created = await tx.clinicDoctorAssociation.create({
        data: {
          clinicId: clinic.id,
          clinicBranchId: branch.id,
          doctorProfileId: doctor.id,
          status: "INVITED",
          type: input.type,
          message: input.message,
          invitedByUserId: ownerUserId,
          inviteTokenHash: hash,
          expiresAt,
          permissions: { create: {} },
        },
        include: associationInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId: ownerUserId,
          action: "association.invited",
          entityType: "clinic_doctor_association",
          entityId: created.id,
          metadata: { doctorSlug: doctor.slug, branchId: branch.id },
        },
      });
      return created;
    });

    return { association, inviteToken: token };
  } catch (error) {
    // Partial unique index race
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      throw new AuthorizationError(
        "ASSOCIATION_DUPLICATE",
        "An open association already exists for this doctor and branch.",
        409,
      );
    }
    throw error;
  }
}

export async function doctorRequestAssociation(
  db: PrismaClient,
  userId: string,
  input: DoctorRequestAssociationInput,
): Promise<AssociationWithRelations> {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  if (doctor.verificationStatus === "SUSPENDED") {
    throw new AuthorizationError(
      "DOCTOR_SUSPENDED",
      "Suspended doctors cannot request associations.",
      403,
    );
  }

  const clinic = await db.clinic.findUnique({
    where: { slug: input.clinicSlug },
    include: { branches: true },
  });
  if (!clinic) {
    throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  }
  const branch = clinic.branches.find(
    (b) => b.slug === input.branchSlug && b.isActive,
  );
  if (!branch) {
    throw new AuthorizationError(
      "BRANCH_NOT_FOUND",
      "Branch not found on that clinic.",
      404,
    );
  }

  const existing = await findOpenAssociation(db, doctor.id, branch.id);
  if (existing) {
    throw new AuthorizationError(
      "ASSOCIATION_DUPLICATE",
      `An open association already exists (${existing.status}).`,
      409,
    );
  }

  const clinicOpenCount = await db.clinicDoctorAssociation.count({
    where: { clinicId: clinic.id, status: { in: OPEN_STATUSES } },
  });
  await assertWithinLimit(
    db,
    { kind: "clinic", clinicId: clinic.id },
    "max_doctors",
    clinicOpenCount + 1,
  );

  const doctorOpenCount = await db.clinicDoctorAssociation.count({
    where: { doctorProfileId: doctor.id, status: { in: OPEN_STATUSES } },
  });
  await assertWithinLimit(
    db,
    { kind: "doctor", doctorProfileId: doctor.id },
    "max_clinic_associations",
    doctorOpenCount + 1,
  );

  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

  try {
    return await db.$transaction(async (tx) => {
      const created = await tx.clinicDoctorAssociation.create({
        data: {
          clinicId: clinic.id,
          clinicBranchId: branch.id,
          doctorProfileId: doctor.id,
          status: "REQUESTED",
          type: input.type,
          message: input.message,
          requestedByUserId: userId,
          expiresAt,
          permissions: { create: {} },
        },
        include: associationInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: "association.requested",
          entityType: "clinic_doctor_association",
          entityId: created.id,
          metadata: { clinicSlug: clinic.slug, branchSlug: branch.slug },
        },
      });
      return created;
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      throw new AuthorizationError(
        "ASSOCIATION_DUPLICATE",
        "An open association already exists for this doctor and branch.",
        409,
      );
    }
    throw error;
  }
}

async function loadAssociation(
  db: PrismaClient,
  associationId: string,
): Promise<AssociationWithRelations> {
  const row = await db.clinicDoctorAssociation.findUnique({
    where: { id: associationId },
    include: associationInclude,
  });
  if (!row) {
    throw new AuthorizationError(
      "ASSOCIATION_NOT_FOUND",
      "Association not found.",
      404,
    );
  }
  return expireIfNeeded(db, row);
}

export async function doctorAcceptInvite(
  db: PrismaClient,
  userId: string,
  associationId: string,
  inviteToken?: string,
): Promise<AssociationWithRelations> {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }

  const association = await loadAssociation(db, associationId);
  if (association.doctorProfileId !== doctor.id) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You cannot respond to another doctor's invite.",
      403,
    );
  }
  if (association.status === "EXPIRED") {
    throw new AuthorizationError(
      "ASSOCIATION_EXPIRED",
      "This invite has expired.",
      410,
    );
  }
  if (association.status !== "INVITED") {
    throw new AuthorizationError(
      "ASSOCIATION_INVALID_STATE",
      `Cannot accept association in status ${association.status}.`,
      409,
    );
  }

  // Optional invite token (email/deep-link). Authenticated invitee may omit it.
  // Wrong token always fails. Replay is blocked by status after first accept.
  if (inviteToken) {
    if (
      !association.inviteTokenHash ||
      hashToken(inviteToken) !== association.inviteTokenHash
    ) {
      throw new AuthorizationError(
        "INVITE_TOKEN_INVALID",
        "Invite token is invalid.",
        400,
      );
    }
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.clinicDoctorAssociation.update({
      where: { id: association.id },
      data: {
        status: "ACTIVE",
        inviteTokenHash: null,
        respondedAt: new Date(),
        activatedAt: new Date(),
      },
      include: associationInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "association.accepted_by_doctor",
        entityType: "clinic_doctor_association",
        entityId: association.id,
      },
    });
    return updated;
  });
}

export async function doctorRejectInvite(
  db: PrismaClient,
  userId: string,
  associationId: string,
): Promise<AssociationWithRelations> {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }

  const association = await loadAssociation(db, associationId);
  if (association.doctorProfileId !== doctor.id) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You cannot respond to another doctor's invite.",
      403,
    );
  }
  if (association.status !== "INVITED") {
    throw new AuthorizationError(
      "ASSOCIATION_INVALID_STATE",
      `Cannot reject association in status ${association.status}.`,
      409,
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.clinicDoctorAssociation.update({
      where: { id: association.id },
      data: {
        status: "REJECTED",
        inviteTokenHash: null,
        respondedAt: new Date(),
        endedAt: new Date(),
      },
      include: associationInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "association.rejected_by_doctor",
        entityType: "clinic_doctor_association",
        entityId: association.id,
      },
    });
    return updated;
  });
}

export async function clinicAcceptRequest(
  db: PrismaClient,
  ownerUserId: string,
  associationId: string,
): Promise<AssociationWithRelations> {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const association = await loadAssociation(db, associationId);

  if (association.clinicId !== clinic.id) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You cannot manage another clinic's associations.",
      403,
    );
  }
  if (association.status === "EXPIRED") {
    throw new AuthorizationError(
      "ASSOCIATION_EXPIRED",
      "This request has expired.",
      410,
    );
  }
  if (association.status !== "REQUESTED") {
    throw new AuthorizationError(
      "ASSOCIATION_INVALID_STATE",
      `Cannot accept association in status ${association.status}.`,
      409,
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.clinicDoctorAssociation.update({
      where: { id: association.id },
      data: {
        status: "ACTIVE",
        respondedAt: new Date(),
        activatedAt: new Date(),
      },
      include: associationInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: ownerUserId,
        action: "association.accepted_by_clinic",
        entityType: "clinic_doctor_association",
        entityId: association.id,
      },
    });
    return updated;
  });
}

export async function clinicRejectRequest(
  db: PrismaClient,
  ownerUserId: string,
  associationId: string,
): Promise<AssociationWithRelations> {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const association = await loadAssociation(db, associationId);

  if (association.clinicId !== clinic.id) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You cannot manage another clinic's associations.",
      403,
    );
  }
  if (association.status !== "REQUESTED") {
    throw new AuthorizationError(
      "ASSOCIATION_INVALID_STATE",
      `Cannot reject association in status ${association.status}.`,
      409,
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.clinicDoctorAssociation.update({
      where: { id: association.id },
      data: {
        status: "REJECTED",
        respondedAt: new Date(),
        endedAt: new Date(),
      },
      include: associationInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: ownerUserId,
        action: "association.rejected_by_clinic",
        entityType: "clinic_doctor_association",
        entityId: association.id,
      },
    });
    return updated;
  });
}

export async function cancelAssociation(
  db: PrismaClient,
  userId: string,
  associationId: string,
  as: "clinic" | "doctor",
): Promise<AssociationWithRelations> {
  const association = await loadAssociation(db, associationId);

  if (as === "clinic") {
    const clinic = await requireOwnedClinic(db, userId);
    if (association.clinicId !== clinic.id) {
      throw new AuthorizationError(
        "FORBIDDEN",
        "You cannot manage another clinic's associations.",
        403,
      );
    }
  } else {
    const doctor = await getDoctorByUserId(db, userId);
    if (!doctor || association.doctorProfileId !== doctor.id) {
      throw new AuthorizationError(
        "FORBIDDEN",
        "You cannot cancel another doctor's association.",
        403,
      );
    }
  }

  if (association.status !== "INVITED" && association.status !== "REQUESTED") {
    throw new AuthorizationError(
      "ASSOCIATION_INVALID_STATE",
      `Cannot cancel association in status ${association.status}.`,
      409,
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.clinicDoctorAssociation.update({
      where: { id: association.id },
      data: {
        status: "CANCELLED",
        inviteTokenHash: null,
        endedAt: new Date(),
      },
      include: associationInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: `association.cancelled_by_${as}`,
        entityType: "clinic_doctor_association",
        entityId: association.id,
      },
    });
    return updated;
  });
}

export async function endAssociation(
  db: PrismaClient,
  ownerUserId: string,
  associationId: string,
): Promise<AssociationWithRelations> {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const association = await loadAssociation(db, associationId);

  if (association.clinicId !== clinic.id) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You cannot manage another clinic's associations.",
      403,
    );
  }
  if (association.status !== "ACTIVE" && association.status !== "SUSPENDED") {
    throw new AuthorizationError(
      "ASSOCIATION_INVALID_STATE",
      `Cannot end association in status ${association.status}.`,
      409,
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.clinicDoctorAssociation.update({
      where: { id: association.id },
      data: { status: "ENDED", endedAt: new Date() },
      include: associationInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: ownerUserId,
        action: "association.ended",
        entityType: "clinic_doctor_association",
        entityId: association.id,
      },
    });
    return updated;
  });
}

export async function updateAssociationPermissions(
  db: PrismaClient,
  ownerUserId: string,
  associationId: string,
  input: AssociationPermissionsInput,
): Promise<AssociationWithRelations> {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const association = await loadAssociation(db, associationId);

  if (association.clinicId !== clinic.id) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You cannot manage another clinic's associations.",
      403,
    );
  }
  if (association.status !== "ACTIVE") {
    throw new AuthorizationError(
      "ASSOCIATION_INVALID_STATE",
      "Permissions can only be updated on ACTIVE associations.",
      409,
    );
  }

  await db.associationPermission.upsert({
    where: { associationId: association.id },
    create: {
      associationId: association.id,
      canManageOwnSchedule: input.canManageOwnSchedule ?? true,
      canViewBranchAppointments: input.canViewBranchAppointments ?? true,
      canReceiveBookings: input.canReceiveBookings ?? true,
    },
    update: {
      ...(input.canManageOwnSchedule !== undefined
        ? { canManageOwnSchedule: input.canManageOwnSchedule }
        : {}),
      ...(input.canViewBranchAppointments !== undefined
        ? { canViewBranchAppointments: input.canViewBranchAppointments }
        : {}),
      ...(input.canReceiveBookings !== undefined
        ? { canReceiveBookings: input.canReceiveBookings }
        : {}),
    },
  });

  return loadAssociation(db, associationId);
}

export function toAssociationDto(
  association: AssociationWithRelations,
  opts?: { includeInviteTokenHint?: boolean },
) {
  return {
    id: association.id,
    status: association.status,
    type: association.type,
    message: association.message,
    expiresAt: association.expiresAt,
    respondedAt: association.respondedAt,
    activatedAt: association.activatedAt,
    endedAt: association.endedAt,
    createdAt: association.createdAt,
    clinic: association.clinic,
    branch: association.branch,
    doctor: {
      id: association.doctor.id,
      slug: association.doctor.slug,
      displayName: association.doctor.displayName,
      verificationStatus: association.doctor.verificationStatus,
    },
    permissions: association.permissions
      ? {
          canManageOwnSchedule: association.permissions.canManageOwnSchedule,
          canViewBranchAppointments:
            association.permissions.canViewBranchAppointments,
          canReceiveBookings: association.permissions.canReceiveBookings,
        }
      : null,
    hasInviteToken: opts?.includeInviteTokenHint
      ? Boolean(association.inviteTokenHash)
      : undefined,
  };
}

/** Inbound items the signed-in doctor must Accept / Reject (clinic invites). */
export type AssociationInboxItem = {
  id: string;
  kind: "invite" | "request";
  title: string;
  subtitle: string;
  message: string | null;
  createdAt: Date;
};

export async function listDoctorAssociationInbox(
  db: PrismaClient,
  userId: string,
): Promise<AssociationInboxItem[]> {
  const rows = await listDoctorAssociations(db, userId);
  return rows
    .filter((row) => row.status === "INVITED")
    .map((row) => ({
      id: row.id,
      kind: "invite" as const,
      title: row.clinic.name,
      subtitle: `${row.branch.name}${row.branch.city ? ` · ${row.branch.city}` : ""}`,
      message: row.message,
      createdAt: row.createdAt,
    }));
}

/** Inbound items the clinic owner must Accept / Reject (doctor join requests). */
export async function listClinicAssociationInbox(
  db: PrismaClient,
  ownerUserId: string,
): Promise<AssociationInboxItem[]> {
  const rows = await listClinicAssociations(db, ownerUserId);
  return rows
    .filter((row) => row.status === "REQUESTED")
    .map((row) => ({
      id: row.id,
      kind: "request" as const,
      title: row.doctor.displayName ?? row.doctor.slug,
      subtitle: `${row.branch.name}${row.branch.city ? ` · ${row.branch.city}` : ""}`,
      message: row.message,
      createdAt: row.createdAt,
    }));
}
