import type { PrismaClient, VerificationStatus } from "@docbook/database";
import { Prisma } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { slugifyDoctorName, withSlugSuffix } from "../doctors/slug";
import { RESERVED_DOCTOR_SLUGS } from "../doctors/slug";

export type ListAdminDoctorsOpts = {
  q?: string;
  status?: VerificationStatus;
  specialityId?: string;
  clinicId?: string;
  sort?: "name" | "created" | "clinics" | "appointments";
  dir?: "asc" | "desc";
  take: number;
  skip: number;
};

function doctorSearchWhere(q?: string): Prisma.DoctorProfileWhereInput {
  const term = q?.trim();
  if (!term) return {};
  return {
    OR: [
      { displayName: { contains: term, mode: "insensitive" } },
      { slug: { contains: term, mode: "insensitive" } },
      { registrationNumber: { contains: term, mode: "insensitive" } },
      { user: { email: { contains: term, mode: "insensitive" } } },
      { user: { phone: { contains: term, mode: "insensitive" } } },
      { user: { name: { contains: term, mode: "insensitive" } } },
    ],
  };
}

export async function listAdminDoctors(
  db: PrismaClient,
  opts: ListAdminDoctorsOpts,
) {
  const where: Prisma.DoctorProfileWhereInput = {
    ...doctorSearchWhere(opts.q),
    ...(opts.status ? { verificationStatus: opts.status } : {}),
    ...(opts.specialityId
      ? { specialities: { some: { specialityId: opts.specialityId } } }
      : {}),
    ...(opts.clinicId
      ? { associations: { some: { clinicId: opts.clinicId } } }
      : {}),
  };

  const dir = opts.dir === "desc" ? "desc" : "asc";
  let orderBy: Prisma.DoctorProfileOrderByWithRelationInput[] = [
    { createdAt: "desc" },
  ];
  if (opts.sort === "name") {
    orderBy = [{ displayName: dir }, { slug: dir }];
  } else if (opts.sort === "created") {
    orderBy = [{ createdAt: dir }];
  }

  const [rows, total] = await db.$transaction([
    db.doctorProfile.findMany({
      where,
      skip: opts.skip,
      take: opts.take,
      orderBy: [...orderBy, { id: "asc" }],
      select: {
        id: true,
        slug: true,
        displayName: true,
        registrationCouncil: true,
        registrationNumber: true,
        verificationStatus: true,
        consultationFeePaise: true,
        photoObjectKey: true,
        isDemo: true,
        createdAt: true,
        user: { select: { email: true, phone: true, name: true } },
        specialities: {
          select: { speciality: { select: { id: true, name: true } } },
        },
        _count: {
          select: {
            associations: { where: { status: "ACTIVE" } },
            appointments: true,
          },
        },
      },
    }),
    db.doctorProfile.count({ where }),
  ]);

  const ids = rows.map((r) => r.id);
  const clinicCounts =
    ids.length === 0
      ? []
      : await db.$queryRaw<
          Array<{
            doctorProfileId: string;
            active_clinics: bigint;
            total_clinics: bigint;
          }>
        >(Prisma.sql`
          SELECT a."doctorProfileId",
                 COUNT(DISTINCT a."clinicId") FILTER (WHERE a.status = 'ACTIVE') AS active_clinics,
                 COUNT(DISTINCT a."clinicId") AS total_clinics
          FROM clinic_doctor_association a
          WHERE a."doctorProfileId" IN (${Prisma.join(ids)})
          GROUP BY 1
        `);

  const byDoctor = new Map(
    clinicCounts.map((c) => [
      c.doctorProfileId,
      {
        activeClinics: Number(c.active_clinics),
        totalClinics: Number(c.total_clinics),
      },
    ]),
  );

  let doctors = rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    displayName: r.displayName,
    registrationCouncil: r.registrationCouncil,
    registrationNumber: r.registrationNumber,
    verificationStatus: r.verificationStatus,
    consultationFeePaise: r.consultationFeePaise,
    photoObjectKey: r.photoObjectKey,
    isDemo: r.isDemo,
    createdAt: r.createdAt,
    user: r.user,
    specialities: r.specialities.map((s) => s.speciality),
    activeAssociationBranches: r._count.associations,
    appointmentCount: r._count.appointments,
    activeClinics: byDoctor.get(r.id)?.activeClinics ?? 0,
    totalClinics: byDoctor.get(r.id)?.totalClinics ?? 0,
  }));

  if (opts.sort === "clinics" || opts.sort === "appointments") {
    const key = opts.sort === "clinics" ? "activeClinics" : "appointmentCount";
    doctors = [...doctors].sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      return dir === "asc" ? av - bv : bv - av;
    });
  }

  return { doctors, total };
}

export async function getAdminDoctor(db: PrismaClient, id: string) {
  const doctor = await db.doctorProfile.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, phone: true, name: true } },
      specialities: { include: { speciality: true } },
      qualifications: true,
      locations: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      documents: true,
      department: true,
      landingTemplate: true,
      associations: {
        include: {
          clinic: { select: { id: true, name: true, slug: true } },
          branch: {
            select: { id: true, name: true, city: true, state: true },
          },
          department: { select: { id: true, name: true } },
          schedules: { where: { isActive: true }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
      },
      scheduleExceptions: { orderBy: { date: "desc" }, take: 100 },
      _count: { select: { appointments: true } },
    },
  });
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  }
  return doctor;
}

async function uniqueAdminDoctorSlug(
  db: PrismaClient,
  displayName: string,
  excludeId?: string,
) {
  let base = slugifyDoctorName(displayName);
  if (RESERVED_DOCTOR_SLUGS.has(base)) base = "doctor";
  const existing = await db.doctorProfile.findUnique({ where: { slug: base } });
  if (!existing || existing.id === excludeId) return base;
  return withSlugSuffix(base, excludeId?.slice(-6).toLowerCase() || "doc");
}

export async function createAdminDoctor(
  db: PrismaClient,
  input: {
    userId?: string;
    invite?: { email: string; name: string; phone?: string };
    professional: {
      displayName: string;
      gender?: string;
      bio?: string;
      specialityIds?: string[];
      registrationCouncil?: string;
      registrationNumber?: string;
      registrationYear?: number;
      yearsExperience?: number;
      languages?: string[];
    };
    approveImmediately?: boolean;
    actorId: string;
  },
) {
  let userId = input.userId;
  if (!userId && input.invite) {
    const existing = await db.user.findUnique({
      where: { email: input.invite.email.toLowerCase() },
    });
    if (existing) {
      userId = existing.id;
    } else {
      throw new AuthorizationError(
        "USER_NOT_FOUND",
        "Invitee must register first (no admin-set passwords). Create the user via sign-up, then link.",
        400,
      );
    }
  }
  if (!userId) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "userId or invite email required.",
      400,
    );
  }

  const existingProfile = await db.doctorProfile.findUnique({
    where: { userId },
  });
  if (existingProfile) {
    throw new AuthorizationError(
      "DOCTOR_EXISTS",
      "User already has a doctor profile.",
      409,
    );
  }

  const slug = await uniqueAdminDoctorSlug(db, input.professional.displayName);
  const now = new Date();
  const approve = Boolean(input.approveImmediately);

  return db.$transaction(async (tx) => {
    await tx.userRole.upsert({
      where: { userId_role: { userId: userId!, role: "DOCTOR" } },
      create: { userId: userId!, role: "DOCTOR" },
      update: {},
    });

    const doctor = await tx.doctorProfile.create({
      data: {
        userId: userId!,
        slug,
        displayName: input.professional.displayName,
        gender: (input.professional.gender as never) ?? "UNSPECIFIED",
        bio: input.professional.bio,
        registrationCouncil: input.professional.registrationCouncil,
        registrationNumber: input.professional.registrationNumber,
        registrationYear: input.professional.registrationYear,
        yearsExperience: input.professional.yearsExperience,
        languages: input.professional.languages ?? [],
        verificationStatus: approve ? "APPROVED" : "DRAFT",
        submittedAt: approve ? now : null,
        reviewedAt: approve ? now : null,
        onboardingStep: "SUBMITTED",
        specialities: input.professional.specialityIds?.length
          ? {
              create: input.professional.specialityIds.map((specialityId) => ({
                specialityId,
              })),
            }
          : undefined,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: "admin.doctor_created",
        entityType: "doctor_profile",
        entityId: doctor.id,
        metadata: {
          userId,
          approveImmediately: approve,
          slug: doctor.slug,
        },
      },
    });

    return doctor;
  });
}

export async function updateAdminDoctor(
  db: PrismaClient,
  id: string,
  input: Record<string, unknown>,
  actorId: string,
) {
  const existing = await db.doctorProfile.findUnique({ where: { id } });
  if (!existing) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  }

  const data: Prisma.DoctorProfileUpdateInput = {};
  const keys = [
    "displayName",
    "gender",
    "bio",
    "registrationCouncil",
    "registrationNumber",
    "registrationYear",
    "yearsExperience",
    "languages",
    "consultationFeePaise",
    "followUpFeePaise",
    "appointmentDurationMin",
    "bookingNoticeHours",
    "advanceBookingDays",
    "offersTelemedicine",
    "bufferMin",
    "slug",
  ] as const;

  for (const k of keys) {
    if (k in input && input[k] !== undefined) {
      (data as Record<string, unknown>)[k] = input[k];
    }
  }
  if ("landingTemplateId" in input) {
    data.landingTemplate =
      input.landingTemplateId == null
        ? { disconnect: true }
        : { connect: { id: input.landingTemplateId as string } };
  }
  if ("departmentId" in input) {
    data.department =
      input.departmentId == null
        ? { disconnect: true }
        : { connect: { id: input.departmentId as string } };
  }
  if (Array.isArray(input.specialityIds)) {
    const ids = input.specialityIds as string[];
    await db.doctorSpeciality.deleteMany({ where: { doctorProfileId: id } });
    if (ids.length) {
      await db.doctorSpeciality.createMany({
        data: ids.map((specialityId) => ({
          doctorProfileId: id,
          specialityId,
        })),
      });
    }
  }

  const doctor = await db.doctorProfile.update({ where: { id }, data });
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.doctor_updated",
      entityType: "doctor_profile",
      entityId: id,
      metadata: { fields: Object.keys(input) },
    },
  });
  return doctor;
}

export async function attachDoctorClinic(
  db: PrismaClient,
  doctorId: string,
  input: {
    clinicId: string;
    clinicBranchId: string;
    type?: "VISITING" | "PERMANENT" | "CONSULTANT" | "OTHER";
    departmentId?: string | null;
    roomLabel?: string | null;
    feeOverridePaise?: number | null;
    activateImmediately?: boolean;
  },
  actorId: string,
) {
  const doctor = await db.doctorProfile.findUnique({ where: { id: doctorId } });
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  }
  const branch = await db.clinicBranch.findFirst({
    where: { id: input.clinicBranchId, clinicId: input.clinicId },
  });
  if (!branch) {
    throw new AuthorizationError(
      "BRANCH_NOT_FOUND",
      "Clinic branch not found.",
      404,
    );
  }

  const open = await db.clinicDoctorAssociation.findFirst({
    where: {
      doctorProfileId: doctorId,
      clinicBranchId: input.clinicBranchId,
      status: { in: ["INVITED", "REQUESTED", "ACTIVE"] },
    },
  });
  if (open) {
    throw new AuthorizationError(
      "ASSOCIATION_EXISTS",
      "An open association already exists for this doctor and branch.",
      409,
    );
  }

  const activate = input.activateImmediately !== false;
  const now = new Date();
  const row = await db.$transaction(async (tx) => {
    const association = await tx.clinicDoctorAssociation.create({
      data: {
        clinicId: input.clinicId,
        clinicBranchId: input.clinicBranchId,
        doctorProfileId: doctorId,
        status: activate ? "ACTIVE" : "INVITED",
        type: input.type ?? "VISITING",
        departmentId: input.departmentId ?? null,
        roomLabel: input.roomLabel ?? null,
        feeOverridePaise: input.feeOverridePaise ?? null,
        activatedAt: activate ? now : null,
        invitedByUserId: actorId,
        permissions: {
          create: {},
        },
        schedules: {
          create: { isActive: true },
        },
      },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "admin.doctor_clinic_attached",
        entityType: "doctor_profile",
        entityId: doctorId,
        metadata: {
          associationId: association.id,
          clinicId: input.clinicId,
          clinicBranchId: input.clinicBranchId,
        },
      },
    });
    return association;
  });
  return row;
}

export async function updateDoctorAssociation(
  db: PrismaClient,
  doctorId: string,
  associationId: string,
  input: {
    type?: "VISITING" | "PERMANENT" | "CONSULTANT" | "OTHER";
    departmentId?: string | null;
    roomLabel?: string | null;
    feeOverridePaise?: number | null;
    status?: "ACTIVE" | "SUSPENDED";
  },
  actorId: string,
) {
  const association = await db.clinicDoctorAssociation.findFirst({
    where: { id: associationId, doctorProfileId: doctorId },
  });
  if (!association) {
    throw new AuthorizationError(
      "ASSOCIATION_NOT_FOUND",
      "Association not found.",
      404,
    );
  }
  const updated = await db.clinicDoctorAssociation.update({
    where: { id: associationId },
    data: {
      ...(input.type ? { type: input.type } : {}),
      ...(input.departmentId !== undefined
        ? { departmentId: input.departmentId }
        : {}),
      ...(input.roomLabel !== undefined ? { roomLabel: input.roomLabel } : {}),
      ...(input.feeOverridePaise !== undefined
        ? { feeOverridePaise: input.feeOverridePaise }
        : {}),
      ...(input.status ? { status: input.status } : {}),
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.doctor_clinic_updated",
      entityType: "doctor_profile",
      entityId: doctorId,
      metadata: { associationId, fields: Object.keys(input) },
    },
  });
  return updated;
}

export async function endDoctorAssociation(
  db: PrismaClient,
  doctorId: string,
  associationId: string,
  actorId: string,
) {
  const association = await db.clinicDoctorAssociation.findFirst({
    where: { id: associationId, doctorProfileId: doctorId },
  });
  if (!association) {
    throw new AuthorizationError(
      "ASSOCIATION_NOT_FOUND",
      "Association not found.",
      404,
    );
  }
  const future = await db.appointment.count({
    where: {
      associationId,
      status: {
        in: [
          "HELD",
          "PENDING_CONFIRMATION",
          "CONFIRMED",
          "CHECKED_IN",
          "IN_CONSULTATION",
        ],
      },
      startsAt: { gte: new Date() },
    },
  });
  if (future > 0) {
    throw new AuthorizationError(
      "HAS_FUTURE_APPOINTMENTS",
      "Cannot end association with upcoming appointments.",
      409,
    );
  }
  const updated = await db.clinicDoctorAssociation.update({
    where: { id: associationId },
    data: { status: "ENDED", endedAt: new Date() },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.doctor_clinic_ended",
      entityType: "doctor_profile",
      entityId: doctorId,
      metadata: { associationId },
    },
  });
  return updated;
}

export async function updateDoctorAvailability(
  db: PrismaClient,
  doctorId: string,
  input: {
    weeklyAvailability: unknown;
    appointmentDurationMin?: number;
    bufferMin?: number;
    bookingNoticeHours?: number;
    advanceBookingDays?: number;
  },
  actorId: string,
) {
  const doctor = await db.doctorProfile.update({
    where: { id: doctorId },
    data: {
      weeklyAvailability: input.weeklyAvailability as never,
      ...(input.appointmentDurationMin != null
        ? { appointmentDurationMin: input.appointmentDurationMin }
        : {}),
      ...(input.bufferMin != null ? { bufferMin: input.bufferMin } : {}),
      ...(input.bookingNoticeHours != null
        ? { bookingNoticeHours: input.bookingNoticeHours }
        : {}),
      ...(input.advanceBookingDays != null
        ? { advanceBookingDays: input.advanceBookingDays }
        : {}),
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.doctor_availability_updated",
      entityType: "doctor_profile",
      entityId: doctorId,
      metadata: {},
    },
  });
  return doctor;
}
