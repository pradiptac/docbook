import type {
  AppointmentPaymentStatus,
  AppointmentStatus,
  PlanAudience,
  Prisma,
  PrismaClient,
  UserRoleName,
  VerificationStatus,
} from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import {
  setClinicVerificationStatus,
  toClinicDto,
  type ClinicWithRelations,
} from "../clinics/service";
import {
  setDoctorVerificationStatus,
  toDoctorDto,
  type DoctorWithRelations,
} from "../doctors/service";
import { slugifyDoctorName } from "../doctors/slug";
import {
  grantPlanByCode,
  listPlans,
  toPlanDto,
  toSubscriptionDto,
  type PlanWithFeatures,
  type SubscriptionWithPlan,
} from "../subscriptions/service";
import type { SubscriptionOwner } from "../subscriptions/feature-keys";

const QUEUE_STATUSES: VerificationStatus[] = [
  "PENDING",
  "UNDER_REVIEW",
  "REJECTED",
  "SUSPENDED",
];

function slugifyCatalog(name: string, fallback = "item"): string {
  return slugifyDoctorName(name) || fallback;
}

function slugifySpeciality(name: string): string {
  return slugifyCatalog(name, "speciality");
}

export type CatalogKind =
  | "speciality"
  | "qualification"
  | "department"
  | "registration_council"
  | "spoken_language"
  | "indian_state";

type CatalogRow = {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  code?: string | null;
};

/** Prisma delegate accessor — cast avoids incompatible union call signatures. */
function catalogDelegate(db: PrismaClient, kind: CatalogKind): {
  findMany: (args: unknown) => Promise<CatalogRow[]>;
  findUnique: (args: unknown) => Promise<CatalogRow | null>;
  create: (args: unknown) => Promise<CatalogRow>;
  update: (args: unknown) => Promise<CatalogRow>;
} {
  switch (kind) {
    case "speciality":
      return db.speciality as never;
    case "qualification":
      return db.qualification as never;
    case "department":
      return db.department as never;
    case "registration_council":
      return db.registrationCouncil as never;
    case "spoken_language":
      return db.spokenLanguage as never;
    case "indian_state":
      return db.indianState as never;
  }
}

export async function listCatalog(
  db: PrismaClient,
  kind: CatalogKind,
  opts?: { activeOnly?: boolean },
): Promise<CatalogRow[]> {
  const where = opts?.activeOnly ? { isActive: true } : undefined;
  return catalogDelegate(db, kind).findMany({
    where,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function createCatalogItem(
  db: PrismaClient,
  kind: CatalogKind,
  input: {
    name: string;
    slug?: string;
    sortOrder?: number;
    isActive?: boolean;
  },
  actorId: string,
) {
  const slug = input.slug?.trim() || slugifyCatalog(input.name, kind);
  try {
    return await db.$transaction(async (tx) => {
      const row = await catalogDelegate(tx as unknown as PrismaClient, kind).create({
        data: {
          name: input.name.trim(),
          slug,
          sortOrder: input.sortOrder ?? 0,
          isActive: input.isActive ?? true,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: `admin.${kind}_created`,
          entityType: kind,
          entityId: row.id,
          metadata: { name: row.name, slug: row.slug },
        },
      });
      return row;
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      throw new AuthorizationError(
        "CATALOG_EXISTS",
        `A ${kind.replaceAll("_", " ")} with that name or slug already exists.`,
        409,
      );
    }
    throw error;
  }
}

export async function updateCatalogItem(
  db: PrismaClient,
  kind: CatalogKind,
  id: string,
  input: {
    name?: string;
    slug?: string;
    sortOrder?: number;
    isActive?: boolean;
  },
  actorId: string,
) {
  const existing = await catalogDelegate(db, kind).findUnique({ where: { id } });
  if (!existing) {
    throw new AuthorizationError(
      "NOT_FOUND",
      `${kind.replaceAll("_", " ")} not found.`,
      404,
    );
  }

  try {
    return await db.$transaction(async (tx) => {
      const row = await catalogDelegate(tx as unknown as PrismaClient, kind).update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.slug !== undefined ? { slug: input.slug.trim() } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: `admin.${kind}_updated`,
          entityType: kind,
          entityId: id,
          metadata: { name: row.name, slug: row.slug },
        },
      });
      return row;
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      throw new AuthorizationError(
        "CATALOG_EXISTS",
        `A ${kind.replaceAll("_", " ")} with that name or slug already exists.`,
        409,
      );
    }
    throw error;
  }
}

export async function deleteCatalogItem(
  db: PrismaClient,
  kind: CatalogKind,
  id: string,
  actorId: string,
) {
  if (kind === "speciality") {
    await deleteSpeciality(db, id, actorId);
    return;
  }
  if (kind === "qualification") {
    const existing = await db.qualification.findUnique({
      where: { id },
      include: { _count: { select: { doctors: true } } },
    });
    if (!existing) {
      throw new AuthorizationError("NOT_FOUND", "Qualification not found.", 404);
    }
    if (existing._count.doctors > 0) {
      throw new AuthorizationError(
        "QUALIFICATION_IN_USE",
        "Cannot delete a qualification assigned to doctors. Deactivate it instead.",
        409,
      );
    }
    await db.$transaction(async (tx) => {
      await tx.qualification.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "admin.qualification_deleted",
          entityType: "qualification",
          entityId: id,
          metadata: { name: existing.name, slug: existing.slug },
        },
      });
    });
    return;
  }
  if (kind === "department") {
    const existing = await db.department.findUnique({
      where: { id },
      include: { _count: { select: { doctors: true, clinics: true } } },
    });
    if (!existing) {
      throw new AuthorizationError("NOT_FOUND", "Department not found.", 404);
    }
    if (existing._count.doctors > 0 || existing._count.clinics > 0) {
      throw new AuthorizationError(
        "DEPARTMENT_IN_USE",
        "Cannot delete a department assigned to doctors or clinics. Deactivate it instead.",
        409,
      );
    }
    await db.$transaction(async (tx) => {
      await tx.department.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "admin.department_deleted",
          entityType: "department",
          entityId: id,
          metadata: { name: existing.name, slug: existing.slug },
        },
      });
    });
    return;
  }

  if (kind === "registration_council") {
    const existing = await db.registrationCouncil.findUnique({ where: { id } });
    if (!existing) {
      throw new AuthorizationError(
        "NOT_FOUND",
        "Registration council not found.",
        404,
      );
    }
    await db.$transaction(async (tx) => {
      await tx.registrationCouncil.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "admin.registration_council_deleted",
          entityType: "registration_council",
          entityId: id,
          metadata: { name: existing.name, slug: existing.slug },
        },
      });
    });
    return;
  }

  if (kind === "spoken_language") {
    const existing = await db.spokenLanguage.findUnique({ where: { id } });
    if (!existing) {
      throw new AuthorizationError("NOT_FOUND", "Language not found.", 404);
    }
    await db.$transaction(async (tx) => {
      await tx.spokenLanguage.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "admin.spoken_language_deleted",
          entityType: "spoken_language",
          entityId: id,
          metadata: { name: existing.name, slug: existing.slug },
        },
      });
    });
    return;
  }

  const existing = await db.indianState.findUnique({ where: { id } });
  if (!existing) {
    throw new AuthorizationError("NOT_FOUND", "State not found.", 404);
  }
  await db.$transaction(async (tx) => {
    await tx.indianState.delete({ where: { id } });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "admin.indian_state_deleted",
        entityType: "indian_state",
        entityId: id,
        metadata: { name: existing.name, slug: existing.slug },
      },
    });
  });
}

export async function getAdminOverview(db: PrismaClient) {
  const [
    pendingDoctors,
    pendingClinics,
    approvedDoctors,
    approvedClinics,
    activeSubscriptions,
    paymentsToday,
    appointmentsToday,
    users,
  ] = await Promise.all([
    db.doctorProfile.count({
      where: { verificationStatus: { in: ["PENDING", "UNDER_REVIEW"] } },
    }),
    db.clinic.count({
      where: { verificationStatus: { in: ["PENDING", "UNDER_REVIEW"] } },
    }),
    db.doctorProfile.count({ where: { verificationStatus: "APPROVED" } }),
    db.clinic.count({ where: { verificationStatus: "APPROVED" } }),
    db.subscription.count({
      where: { status: { in: ["ACTIVE", "TRIALING"] } },
    }),
    db.payment.count({
      where: {
        createdAt: { gte: startOfUtcDay() },
      },
    }),
    db.appointment.count({
      where: {
        createdAt: { gte: startOfUtcDay() },
        status: { in: ["HELD", "PENDING_CONFIRMATION", "CONFIRMED"] },
      },
    }),
    db.user.count(),
  ]);

  return {
    pendingDoctors,
    pendingClinics,
    approvedDoctors,
    approvedClinics,
    activeSubscriptions,
    paymentsToday,
    appointmentsToday,
    users,
  };
}

function startOfUtcDay(now = new Date()): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

export async function listDoctorVerificationQueue(
  db: PrismaClient,
  status?: VerificationStatus,
): Promise<ReturnType<typeof toDoctorDto>[]> {
  const statuses = status ? [status] : QUEUE_STATUSES;
  const rows = await db.doctorProfile.findMany({
    where: { verificationStatus: { in: statuses } },
    include: {
      specialities: { include: { speciality: true } },
      qualifications: true,
      locations: true,
      documents: true,
      user: { select: { id: true, email: true, name: true, phone: true } },
    },
    orderBy: [{ submittedAt: "asc" }, { createdAt: "asc" }],
    take: 100,
  });
  return rows.map((d) => toDoctorDto(d as DoctorWithRelations));
}

export async function listClinicVerificationQueue(
  db: PrismaClient,
  status?: VerificationStatus,
): Promise<ReturnType<typeof toClinicDto>[]> {
  const statuses = status ? [status] : QUEUE_STATUSES;
  const rows = await db.clinic.findMany({
    where: { verificationStatus: { in: statuses } },
    include: {
      branches: { orderBy: [{ isPrimary: "desc" }, { name: "asc" }] },
      documents: true,
      departments: { include: { department: true } },
      memberships: {
        include: {
          user: { select: { id: true, email: true, name: true, phone: true } },
        },
      },
    },
    orderBy: [{ submittedAt: "asc" }, { createdAt: "asc" }],
    take: 100,
  });
  return rows.map((c) => toClinicDto(c as ClinicWithRelations));
}

export async function decideDoctorVerification(
  db: PrismaClient,
  doctorId: string,
  actorId: string,
  decision: "approve" | "reject" | "suspend" | "under_review",
  rejectionReason?: string,
): Promise<DoctorWithRelations> {
  const doctor = await db.doctorProfile.findUnique({ where: { id: doctorId } });
  if (!doctor) {
    throw new AuthorizationError("NOT_FOUND", "Doctor not found.", 404);
  }

  if (decision === "under_review") {
    if (
      doctor.verificationStatus !== "PENDING" &&
      doctor.verificationStatus !== "UNDER_REVIEW"
    ) {
      throw new AuthorizationError(
        "INVALID_STATUS",
        "Only pending doctors can be claimed for review.",
        400,
      );
    }
    return setDoctorVerificationStatus(
      db,
      doctorId,
      "UNDER_REVIEW",
      actorId,
    );
  }

  if (decision === "reject" && !rejectionReason?.trim()) {
    throw new AuthorizationError(
      "REJECTION_REASON_REQUIRED",
      "Rejection reason is required.",
      400,
    );
  }

  const status: VerificationStatus =
    decision === "approve"
      ? "APPROVED"
      : decision === "reject"
        ? "REJECTED"
        : "SUSPENDED";

  return setDoctorVerificationStatus(
    db,
    doctorId,
    status,
    actorId,
    rejectionReason,
  );
}

export async function decideClinicVerification(
  db: PrismaClient,
  clinicId: string,
  actorId: string,
  decision: "approve" | "reject" | "suspend" | "under_review",
  rejectionReason?: string,
): Promise<ClinicWithRelations> {
  const clinic = await db.clinic.findUnique({ where: { id: clinicId } });
  if (!clinic) {
    throw new AuthorizationError("NOT_FOUND", "Clinic not found.", 404);
  }

  if (decision === "under_review") {
    if (
      clinic.verificationStatus !== "PENDING" &&
      clinic.verificationStatus !== "UNDER_REVIEW"
    ) {
      throw new AuthorizationError(
        "INVALID_STATUS",
        "Only pending clinics can be claimed for review.",
        400,
      );
    }
    return setClinicVerificationStatus(
      db,
      clinicId,
      "UNDER_REVIEW",
      actorId,
    );
  }

  if (decision === "reject" && !rejectionReason?.trim()) {
    throw new AuthorizationError(
      "REJECTION_REASON_REQUIRED",
      "Rejection reason is required.",
      400,
    );
  }

  const status: VerificationStatus =
    decision === "approve"
      ? "APPROVED"
      : decision === "reject"
        ? "REJECTED"
        : "SUSPENDED";

  return setClinicVerificationStatus(
    db,
    clinicId,
    status,
    actorId,
    rejectionReason,
  );
}

function adminUserSearchWhere(q?: string) {
  const term = q?.trim();
  if (!term) return {};
  return {
    OR: [
      { email: { contains: term, mode: "insensitive" as const } },
      { name: { contains: term, mode: "insensitive" as const } },
      { phone: { contains: term } },
    ],
  };
}

/** Tab counts for /admin/users; multi-role users appear in each matching tab. */
export async function countAdminUsersByRole(db: PrismaClient, q?: string) {
  const qWhere = adminUserSearchWhere(q);
  const [all, grouped] = await Promise.all([
    db.user.count({ where: qWhere }),
    db.userRole.groupBy({
      by: ["role"],
      where: { user: qWhere },
      _count: { _all: true },
    }),
  ]);
  return {
    all,
    byRole: Object.fromEntries(
      grouped.map((g) => [g.role, g._count._all]),
    ) as Partial<Record<UserRoleName, number>>,
  };
}

export async function listAdminUsers(
  db: PrismaClient,
  opts?: {
    q?: string;
    role?: UserRoleName;
    take?: number;
    skip?: number;
  },
) {
  const take = opts?.take ?? 50;
  const skip = opts?.skip ?? 0;
  const where = {
    ...(opts?.role ? { roles: { some: { role: opts.role } } } : {}),
    ...adminUserSearchWhere(opts?.q),
  };
  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      include: {
        roles: true,
        doctorProfile: {
          select: { id: true, slug: true, verificationStatus: true },
        },
        patientProfile: { select: { id: true } },
        clinicMemberships: {
          select: {
            clinicId: true,
            role: true,
            clinic: { select: { name: true, slug: true } },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take,
      skip,
    }),
    db.user.count({ where }),
  ]);

  return {
    total,
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      emailVerified: u.emailVerified,
      createdAt: u.createdAt,
      roles: u.roles.map((r) => r.role),
      doctorProfile: u.doctorProfile,
      patientProfileId: u.patientProfile?.id ?? null,
      clinicMemberships: u.clinicMemberships.map((m) => ({
        clinicId: m.clinicId,
        role: m.role,
        clinicName: m.clinic.name,
        clinicSlug: m.clinic.slug,
      })),
    })),
  };
}

export async function addUserRole(
  db: PrismaClient,
  userId: string,
  role: UserRoleName,
  actorId: string,
) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthorizationError("NOT_FOUND", "User not found.", 404);
  }

  await db.$transaction(async (tx) => {
    await tx.userRole.upsert({
      where: { userId_role: { userId, role } },
      create: { userId, role },
      update: {},
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "admin.user_role_added",
        entityType: "user",
        entityId: userId,
        metadata: { role },
      },
    });
  });

  return listAdminUsers(db, { q: user.email, take: 1 }).then(
    (page) => page.users[0],
  );
}

export async function removeUserRole(
  db: PrismaClient,
  userId: string,
  role: UserRoleName,
  actorId: string,
) {
  if (role === "SUPER_ADMIN" && userId === actorId) {
    throw new AuthorizationError(
      "CANNOT_REMOVE_OWN_ADMIN",
      "You cannot remove your own SUPER_ADMIN role.",
      400,
    );
  }

  const existing = await db.userRole.findUnique({
    where: { userId_role: { userId, role } },
  });
  if (!existing) {
    throw new AuthorizationError("NOT_FOUND", "Role assignment not found.", 404);
  }

  await db.$transaction(async (tx) => {
    await tx.userRole.delete({
      where: { userId_role: { userId, role } },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "admin.user_role_removed",
        entityType: "user",
        entityId: userId,
        metadata: { role },
      },
    });
  });

  const user = await db.user.findUnique({ where: { id: userId } });
  return listAdminUsers(db, { q: user?.email ?? undefined, take: 1 }).then(
    (page) => page.users[0],
  );
}

export type AdminAuditLogDto = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: Date;
  actor: { id: string; email: string; name: string } | null;
};

export async function listAuditLogs(
  db: PrismaClient,
  opts?: {
    action?: string;
    entityType?: string;
    entityId?: string;
    actorId?: string;
    take?: number;
  },
): Promise<AdminAuditLogDto[]> {
  const take = opts?.take ?? 50;
  const rows = await db.auditLog.findMany({
    where: {
      ...(opts?.action
        ? { action: { contains: opts.action, mode: "insensitive" } }
        : {}),
      ...(opts?.entityType ? { entityType: opts.entityType } : {}),
      ...(opts?.entityId ? { entityId: opts.entityId } : {}),
      ...(opts?.actorId ? { actorId: opts.actorId } : {}),
    },
    include: {
      actor: { select: { id: true, email: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take,
  });

  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    entityType: r.entityType,
    entityId: r.entityId,
    metadata: r.metadata,
    createdAt: r.createdAt,
    actor: r.actor
      ? { id: r.actor.id, email: r.actor.email, name: r.actor.name }
      : null,
  }));
}

export async function createSpeciality(
  db: PrismaClient,
  input: {
    name: string;
    slug?: string;
    sortOrder?: number;
    isActive?: boolean;
  },
  actorId: string,
) {
  return createCatalogItem(db, "speciality", input, actorId);
}

export async function updateSpeciality(
  db: PrismaClient,
  id: string,
  input: {
    name?: string;
    slug?: string;
    sortOrder?: number;
    isActive?: boolean;
  },
  actorId: string,
) {
  return updateCatalogItem(db, "speciality", id, input, actorId);
}

export async function deleteSpeciality(
  db: PrismaClient,
  id: string,
  actorId: string,
) {
  const existing = await db.speciality.findUnique({
    where: { id },
    include: { _count: { select: { doctors: true } } },
  });
  if (!existing) {
    throw new AuthorizationError("NOT_FOUND", "Speciality not found.", 404);
  }
  if (existing._count.doctors > 0) {
    throw new AuthorizationError(
      "SPECIALITY_IN_USE",
      "Cannot delete a speciality assigned to doctors.",
      409,
    );
  }

  await db.$transaction(async (tx) => {
    await tx.speciality.delete({ where: { id } });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "admin.speciality_deleted",
        entityType: "speciality",
        entityId: id,
        metadata: { name: existing.name, slug: existing.slug },
      },
    });
  });
}

export async function listAdminPlans(db: PrismaClient, audience?: PlanAudience) {
  const plans = await db.subscriptionPlan.findMany({
    where: audience ? { audience } : undefined,
    include: { features: true },
    orderBy: [{ audience: "asc" }, { sortOrder: "asc" }],
  });
  return plans.map(toPlanDto);
}

export async function createAdminPlan(
  db: PrismaClient,
  input: {
    code: string;
    name: string;
    audience: PlanAudience;
    description?: string;
    pricePaise?: number | null;
    billingInterval?: string | null;
    sortOrder?: number;
    isPlaceholder?: boolean;
    features: Array<{
      featureKey: string;
      enabled: boolean;
      limitValue: number | null;
    }>;
  },
  actorId: string,
) {
  try {
    const created = await db.$transaction(async (tx) => {
      const plan = await tx.subscriptionPlan.create({
        data: {
          code: input.code,
          name: input.name,
          audience: input.audience,
          description: input.description,
          pricePaise: input.pricePaise ?? null,
          billingInterval: input.billingInterval ?? null,
          sortOrder: input.sortOrder ?? 0,
          isPlaceholder: input.isPlaceholder ?? false,
          isActive: true,
          isDefaultFree: false,
          features: {
            create: input.features.map((f) => ({
              featureKey: f.featureKey,
              enabled: f.enabled,
              limitValue: f.limitValue,
            })),
          },
        },
        include: { features: true },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "admin.plan_created",
          entityType: "subscription_plan",
          entityId: plan.id,
          metadata: { code: plan.code, audience: plan.audience },
        },
      });
      return plan;
    });
    return toPlanDto(created as PlanWithFeatures);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      throw new AuthorizationError(
        "PLAN_EXISTS",
        "A plan with that code already exists.",
        409,
      );
    }
    throw error;
  }
}

export async function updateAdminPlan(
  db: PrismaClient,
  planId: string,
  input: {
    name?: string;
    description?: string | null;
    pricePaise?: number | null;
    billingInterval?: string | null;
    sortOrder?: number;
    isActive?: boolean;
    isPlaceholder?: boolean;
    features?: Array<{
      featureKey: string;
      enabled: boolean;
      limitValue: number | null;
    }>;
  },
  actorId: string,
) {
  const existing = await db.subscriptionPlan.findUnique({
    where: { id: planId },
  });
  if (!existing) {
    throw new AuthorizationError("NOT_FOUND", "Plan not found.", 404);
  }

  // Plan catalogue edits must not rewrite issued Invoice.planSnapshot rows.
  const updated = await db.$transaction(async (tx) => {
    await tx.subscriptionPlan.update({
      where: { id: planId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.pricePaise !== undefined
          ? { pricePaise: input.pricePaise }
          : {}),
        ...(input.billingInterval !== undefined
          ? { billingInterval: input.billingInterval }
          : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.isPlaceholder !== undefined
          ? { isPlaceholder: input.isPlaceholder }
          : {}),
      },
    });

    if (input.features) {
      for (const feature of input.features) {
        await tx.planFeature.upsert({
          where: {
            planId_featureKey: {
              planId,
              featureKey: feature.featureKey,
            },
          },
          create: {
            planId,
            featureKey: feature.featureKey,
            enabled: feature.enabled,
            limitValue: feature.limitValue,
          },
          update: {
            enabled: feature.enabled,
            limitValue: feature.limitValue,
          },
        });
      }
    }

    const plan = await tx.subscriptionPlan.findUniqueOrThrow({
      where: { id: planId },
      include: { features: true },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: "admin.plan_updated",
        entityType: "subscription_plan",
        entityId: planId,
        metadata: {
          code: plan.code,
          fields: Object.keys(input),
        },
      },
    });

    return plan;
  });

  return toPlanDto(updated as PlanWithFeatures);
}

export async function adminGrantPlan(
  db: PrismaClient,
  input: {
    planCode: string;
    ownerKind: "doctor" | "clinic";
    ownerId: string;
  },
  actorId: string,
): Promise<SubscriptionWithPlan> {
  const owner: SubscriptionOwner =
    input.ownerKind === "doctor"
      ? { kind: "doctor", doctorProfileId: input.ownerId }
      : { kind: "clinic", clinicId: input.ownerId };

  if (input.ownerKind === "doctor") {
    const doctor = await db.doctorProfile.findUnique({
      where: { id: input.ownerId },
    });
    if (!doctor) {
      throw new AuthorizationError("NOT_FOUND", "Doctor not found.", 404);
    }
  } else {
    const clinic = await db.clinic.findUnique({ where: { id: input.ownerId } });
    if (!clinic) {
      throw new AuthorizationError("NOT_FOUND", "Clinic not found.", 404);
    }
  }

  try {
    return await grantPlanByCode(db, owner, input.planCode, actorId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Grant failed.";
    throw new AuthorizationError("PLAN_GRANT_FAILED", message, 400);
  }
}

const ADMIN_SUBSCRIPTION_STATUSES = ["ACTIVE", "TRIALING", "CANCELLED"] as const;

export async function listAdminSubscriptions(
  db: PrismaClient,
  opts?: { take?: number; skip?: number },
) {
  const rows = await db.subscription.findMany({
    where: { status: { in: [...ADMIN_SUBSCRIPTION_STATUSES] } },
    include: {
      plan: { include: { features: true } },
      doctor: {
        select: { id: true, displayName: true, slug: true },
      },
      clinic: { select: { id: true, name: true, slug: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: opts?.take ?? 50,
    skip: opts?.skip ?? 0,
  });

  return rows.map((s) => ({
    ...toSubscriptionDto(s as SubscriptionWithPlan),
    doctor: s.doctor,
    clinic: s.clinic,
  }));
}

/** One page of admin subscriptions plus the total, for paginated lists. */
export async function pageAdminSubscriptions(
  db: PrismaClient,
  opts: { page: number; pageSize: number },
) {
  const pageSize = Math.min(Math.max(Math.trunc(opts.pageSize) || 20, 1), 100);
  const total = await db.subscription.count({
    where: { status: { in: [...ADMIN_SUBSCRIPTION_STATUSES] } },
  });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(Math.trunc(opts.page) || 1, 1), pageCount);
  const rows = await listAdminSubscriptions(db, {
    take: pageSize,
    skip: (page - 1) * pageSize,
  });
  return { rows, total, page, pageSize, pageCount };
}

export async function listAdminPayments(
  db: PrismaClient,
  opts?: { take?: number },
) {
  const rows = await db.payment.findMany({
    orderBy: { createdAt: "desc" },
    take: opts?.take ?? 50,
    include: {
      invoice: true,
      refunds: true,
    },
  });
  return rows.map((p) => ({
    id: p.id,
    purpose: p.purpose,
    status: p.status,
    amountPaise: p.amountPaise,
    currency: p.currency,
    provider: p.provider,
    providerOrderId: p.providerOrderId,
    providerPaymentId: p.providerPaymentId,
    createdAt: p.createdAt,
    invoiceId: p.invoice?.id ?? null,
    refundCount: p.refunds.length,
  }));
}

export type AdminAppointmentView =
  | "upcoming"
  | "completed"
  | "cancelled"
  | "noshow";

const UPCOMING_STATUSES: AppointmentStatus[] = [
  "HELD",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
];

function appointmentViewWhere(
  view: AdminAppointmentView | undefined,
  now: Date,
): Prisma.AppointmentWhereInput {
  if (view === "completed") return { status: "COMPLETED" };
  if (view === "cancelled") return { status: { in: ["CANCELLED", "EXPIRED"] } };
  if (view === "noshow") return { status: "NO_SHOW" };
  if (view === "upcoming") {
    return {
      status: { in: UPCOMING_STATUSES },
      startsAt: { gte: now },
    };
  }
  return {};
}

function appointmentBaseWhere(opts: {
  doctorId?: string;
  clinicId?: string;
  branchId?: string;
  status?: AppointmentStatus;
  payment?: AppointmentPaymentStatus;
  from?: Date;
  to?: Date;
  q?: string;
}): Prisma.AppointmentWhereInput {
  const q = opts.q?.trim();
  const parts: Prisma.AppointmentWhereInput[] = [];
  if (opts.doctorId) parts.push({ doctorProfileId: opts.doctorId });
  if (opts.branchId) parts.push({ clinicBranchId: opts.branchId });
  if (opts.clinicId) {
    parts.push({
      OR: [
        { association: { clinicId: opts.clinicId } },
        { clinicBranch: { clinicId: opts.clinicId } },
      ],
    });
  }
  if (opts.status) parts.push({ status: opts.status });
  if (opts.payment) parts.push({ paymentStatus: opts.payment });
  if (opts.from || opts.to) {
    parts.push({
      startsAt: {
        ...(opts.from ? { gte: opts.from } : {}),
        ...(opts.to ? { lte: opts.to } : {}),
      },
    });
  }
  if (q) {
    parts.push({
      OR: [
        { id: q },
        {
          doctor: {
            displayName: { contains: q, mode: "insensitive" as const },
          },
        },
        { doctor: { slug: { contains: q, mode: "insensitive" as const } } },
        {
          patient: { name: { contains: q, mode: "insensitive" as const } },
        },
        {
          patient: { email: { contains: q, mode: "insensitive" as const } },
        },
      ],
    });
  }
  return parts.length === 0 ? {} : { AND: parts };
}

export async function listAdminAppointments(
  db: PrismaClient,
  opts?: {
    doctorId?: string;
    clinicId?: string;
    branchId?: string;
    status?: AppointmentStatus;
    view?: AdminAppointmentView;
    payment?: AppointmentPaymentStatus;
    from?: Date;
    to?: Date;
    q?: string;
    sort?: "startsAt" | "createdAt" | "status";
    dir?: "asc" | "desc";
    take?: number;
    skip?: number;
  },
) {
  const take = opts?.take ?? 50;
  const skip = opts?.skip ?? 0;
  const now = new Date();
  const base = appointmentBaseWhere({
    doctorId: opts?.doctorId,
    clinicId: opts?.clinicId,
    branchId: opts?.branchId,
    status: opts?.status,
    payment: opts?.payment,
    from: opts?.from,
    to: opts?.to,
    q: opts?.q,
  });
  const where: Prisma.AppointmentWhereInput = {
    AND: [base, appointmentViewWhere(opts?.view, now)],
  };

  const dir = opts?.dir === "asc" ? "asc" : "desc";
  let orderBy: Prisma.AppointmentOrderByWithRelationInput = {
    startsAt: dir,
  };
  if (opts?.sort === "createdAt") orderBy = { createdAt: dir };
  else if (opts?.sort === "status") orderBy = { status: dir };
  else if (opts?.sort === "startsAt") orderBy = { startsAt: dir };

  const viewCountWhere = (view: AdminAppointmentView) => ({
    AND: [base, appointmentViewWhere(view, now)],
  });

  const [rows, total, upcoming, completed, cancelled, noshow] =
    await Promise.all([
      db.appointment.findMany({
        where,
        include: {
          doctor: { select: { id: true, displayName: true, slug: true } },
          patient: {
            select: { id: true, name: true, email: true },
          },
        },
        orderBy: [orderBy, { id: "asc" }],
        take,
        skip,
      }),
      db.appointment.count({ where }),
      db.appointment.count({ where: viewCountWhere("upcoming") }),
      db.appointment.count({ where: viewCountWhere("completed") }),
      db.appointment.count({ where: viewCountWhere("cancelled") }),
      db.appointment.count({ where: viewCountWhere("noshow") }),
    ]);

  return {
    total,
    viewCounts: {
      upcoming,
      completed,
      cancelled,
      noshow,
    },
    appointments: rows.map((a) => ({
      id: a.id,
      status: a.status,
      paymentStatus: a.paymentStatus,
      startsAt: a.startsAt,
      endsAt: a.endsAt,
      feePaise: a.feePaise,
      doctor: a.doctor,
      patient: a.patient,
    })),
  };
}
