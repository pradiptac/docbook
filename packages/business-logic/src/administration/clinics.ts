import type { FacilityType, PrismaClient, VerificationStatus } from "@docbook/database";
import { Prisma } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { slugifyClinicName, withSlugSuffix, RESERVED_CLINIC_SLUGS } from "../clinics/slug";
import { createHash, randomBytes } from "node:crypto";

export type ListAdminClinicsOpts = {
  q?: string;
  status?: VerificationStatus;
  facilityType?: FacilityType;
  state?: string;
  city?: string;
  showSandbox?: boolean;
  sort?: "name" | "created" | "doctors" | "branches";
  dir?: "asc" | "desc";
  take: number;
  skip: number;
};

function clinicSearchWhere(q?: string): Prisma.ClinicWhereInput {
  const term = q?.trim();
  if (!term) return {};
  return {
    OR: [
      { name: { contains: term, mode: "insensitive" } },
      { legalName: { contains: term, mode: "insensitive" } },
      { slug: { contains: term, mode: "insensitive" } },
      { contactEmail: { contains: term, mode: "insensitive" } },
      { contactPhone: { contains: term, mode: "insensitive" } },
    ],
  };
}

export async function listAdminClinics(
  db: PrismaClient,
  opts: ListAdminClinicsOpts,
) {
  const where: Prisma.ClinicWhereInput = {
    ...clinicSearchWhere(opts.q),
    ...(opts.status ? { verificationStatus: opts.status } : {}),
    ...(opts.facilityType ? { facilityType: opts.facilityType } : {}),
    ...(opts.showSandbox ? {} : { isSandbox: false }),
    ...(opts.state || opts.city
      ? {
          branches: {
            some: {
              ...(opts.state
                ? { state: { equals: opts.state, mode: "insensitive" } }
                : {}),
              ...(opts.city
                ? { city: { contains: opts.city, mode: "insensitive" } }
                : {}),
            },
          },
        }
      : {}),
  };

  const dir = opts.dir === "desc" ? "desc" : "asc";
  let orderBy: Prisma.ClinicOrderByWithRelationInput[] = [{ createdAt: "desc" }];
  if (opts.sort === "name") orderBy = [{ name: dir }];
  else if (opts.sort === "created") orderBy = [{ createdAt: dir }];

  const [rows, total] = await db.$transaction([
    db.clinic.findMany({
      where,
      skip: opts.skip,
      take: opts.take,
      orderBy: [...orderBy, { id: "asc" }],
      include: {
        branches: {
          where: { isPrimary: true },
          take: 1,
          select: { city: true, state: true, name: true },
        },
        memberships: {
          where: { role: "OWNER" },
          take: 1,
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
        _count: {
          select: {
            branches: true,
            memberships: true,
          },
        },
      },
    }),
    db.clinic.count({ where }),
  ]);

  const ids = rows.map((r) => r.id);
  const doctorCounts =
    ids.length === 0
      ? []
      : await db.$queryRaw<
          Array<{ clinicId: string; registered_doctors: bigint }>
        >(Prisma.sql`
          SELECT a."clinicId",
                 COUNT(DISTINCT a."doctorProfileId") FILTER (WHERE a.status = 'ACTIVE') AS registered_doctors
          FROM clinic_doctor_association a
          WHERE a."clinicId" IN (${Prisma.join(ids)})
          GROUP BY 1
        `);
  const byClinic = new Map(
    doctorCounts.map((c) => [c.clinicId, Number(c.registered_doctors)]),
  );

  let clinics = rows.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    legalName: c.legalName,
    facilityType: c.facilityType,
    verificationStatus: c.verificationStatus,
    isSandbox: c.isSandbox,
    isDemo: c.isDemo,
    logoObjectKey: c.logoObjectKey,
    contactEmail: c.contactEmail,
    contactPhone: c.contactPhone,
    createdAt: c.createdAt,
    primaryBranch: c.branches[0] ?? null,
    owner: c.memberships[0]?.user ?? null,
    branchCount: c._count.branches,
    staffCount: c._count.memberships,
    registeredDoctors: byClinic.get(c.id) ?? 0,
  }));

  if (opts.sort === "doctors" || opts.sort === "branches") {
    const key = opts.sort === "doctors" ? "registeredDoctors" : "branchCount";
    clinics = [...clinics].sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      return dir === "asc" ? av - bv : bv - av;
    });
  }

  return { clinics, total };
}

export async function getAdminClinic(db: PrismaClient, id: string) {
  const clinic = await db.clinic.findUnique({
    where: { id },
    include: {
      branches: { orderBy: [{ isPrimary: "desc" }, { name: "asc" }] },
      departments: { include: { department: true } },
      documents: true,
      memberships: {
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
        },
      },
      invitations: {
        where: { status: "PENDING" },
        orderBy: { createdAt: "desc" },
      },
      landingTemplate: true,
      associations: {
        include: {
          doctor: {
            select: {
              id: true,
              displayName: true,
              slug: true,
              verificationStatus: true,
              specialities: {
                select: { speciality: { select: { id: true, name: true } } },
              },
            },
          },
          branch: { select: { id: true, name: true, city: true } },
          department: { select: { id: true, name: true } },
          schedules: { where: { isActive: true }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
      },
      subscriptions: {
        where: { status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] } },
        include: { plan: true },
        take: 1,
        orderBy: { createdAt: "desc" },
      },
      _count: { select: { associations: true } },
    },
  });
  if (!clinic) {
    throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  }

  const registered = await db.$queryRaw<
    Array<{ registered_doctors: bigint }>
  >(Prisma.sql`
    SELECT COUNT(DISTINCT a."doctorProfileId") FILTER (WHERE a.status = 'ACTIVE') AS registered_doctors
    FROM clinic_doctor_association a
    WHERE a."clinicId" = ${id}
  `);

  const appointments30d = await db.appointment.count({
    where: {
      clinicBranchId: { in: clinic.branches.map((b) => b.id) },
      startsAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    },
  });

  return {
    ...clinic,
    registeredDoctors: Number(registered[0]?.registered_doctors ?? 0),
    appointmentsLast30Days: appointments30d,
  };
}

async function uniqueClinicSlugAdmin(
  db: PrismaClient,
  name: string,
  preferred?: string,
) {
  let base = preferred?.trim() || slugifyClinicName(name);
  if (!base || RESERVED_CLINIC_SLUGS.has(base)) base = "clinic";
  const existing = await db.clinic.findUnique({ where: { slug: base } });
  if (!existing) return base;
  return withSlugSuffix(base, randomBytes(3).toString("hex"));
}

export async function createAdminClinic(
  db: PrismaClient,
  input: {
    facilityType: FacilityType;
    organization: {
      name: string;
      legalName?: string | null;
      description?: string | null;
      websiteUrl?: string | null;
      gstin?: string | null;
      registrationNumber?: string | null;
      contactEmail?: string | null;
      contactPhone?: string | null;
      departmentIds?: string[];
      additionalGstins?: string[] | null;
    };
    slug?: string;
    branches: Array<{
      name: string;
      addressLine1: string;
      addressLine2?: string | null;
      city: string;
      state: string;
      pinCode: string;
      googleMapsUrl?: string | null;
      contactPhone?: string | null;
      operatingHours?: unknown;
      isPrimary?: boolean;
    }>;
    owner: { userId: string } | { inviteEmail: string };
    doctorAssignments?: Array<{
      doctorProfileId: string;
      branchIndex: number;
      type?: "VISITING" | "PERMANENT" | "CONSULTANT" | "OTHER";
    }>;
    verificationStatus?: "DRAFT" | "PENDING" | "APPROVED";
    landingTemplateId?: string | null;
    actorId: string;
  },
) {
  const slug = await uniqueClinicSlugAdmin(
    db,
    input.organization.name,
    input.slug,
  );
  const status = input.verificationStatus ?? "APPROVED";
  const now = new Date();

  return db.$transaction(async (tx) => {
    const clinic = await tx.clinic.create({
      data: {
        name: input.organization.name,
        slug,
        legalName: input.organization.legalName ?? null,
        description: input.organization.description ?? null,
        websiteUrl: input.organization.websiteUrl ?? null,
        gstin: input.organization.gstin ?? null,
        registrationNumber: input.organization.registrationNumber ?? null,
        contactEmail: input.organization.contactEmail ?? null,
        contactPhone: input.organization.contactPhone ?? null,
        additionalGstins: input.organization.additionalGstins ?? undefined,
        facilityType: input.facilityType,
        verificationStatus: status,
        submittedAt: status !== "DRAFT" ? now : null,
        reviewedAt: status === "APPROVED" ? now : null,
        onboardingStep: "SUBMITTED",
        landingTemplateId: input.landingTemplateId ?? null,
        branches: {
          create: input.branches.map((b, i) => ({
            name: b.name,
            slug: slugifyClinicName(b.name) || `branch-${i + 1}`,
            addressLine1: b.addressLine1,
            addressLine2: b.addressLine2 ?? null,
            city: b.city,
            state: b.state,
            pinCode: b.pinCode,
            googleMapsUrl: b.googleMapsUrl ?? null,
            contactPhone: b.contactPhone ?? null,
            operatingHours: (b.operatingHours as never) ?? undefined,
            isPrimary: b.isPrimary ?? i === 0,
          })),
        },
        departments: input.organization.departmentIds?.length
          ? {
              create: input.organization.departmentIds.map((departmentId) => ({
                departmentId,
              })),
            }
          : undefined,
      },
      include: { branches: true },
    });

    if ("userId" in input.owner) {
      await tx.userRole.upsert({
        where: {
          userId_role: { userId: input.owner.userId, role: "CLINIC_OWNER" },
        },
        create: { userId: input.owner.userId, role: "CLINIC_OWNER" },
        update: {},
      });
      await tx.clinicMembership.create({
        data: {
          clinicId: clinic.id,
          userId: input.owner.userId,
          role: "OWNER",
        },
      });
    } else {
      const token = randomBytes(24).toString("hex");
      const hash = createHash("sha256").update(token).digest("hex");
      await tx.clinicInvitation.create({
        data: {
          clinicId: clinic.id,
          email: input.owner.inviteEmail.toLowerCase(),
          role: "OWNER",
          status: "PENDING",
          inviteTokenHash: hash,
          expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          invitedByUserId: input.actorId,
        },
      });
    }

    for (const assign of input.doctorAssignments ?? []) {
      const branch = clinic.branches[assign.branchIndex];
      if (!branch) continue;
      await tx.clinicDoctorAssociation.create({
        data: {
          clinicId: clinic.id,
          clinicBranchId: branch.id,
          doctorProfileId: assign.doctorProfileId,
          status: "ACTIVE",
          type: assign.type ?? "VISITING",
          activatedAt: now,
          invitedByUserId: input.actorId,
          permissions: { create: {} },
          schedules: { create: { isActive: true } },
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: "admin.clinic_created",
        entityType: "clinic",
        entityId: clinic.id,
        metadata: {
          slug: clinic.slug,
          facilityType: input.facilityType,
          verificationStatus: status,
        },
      },
    });

    return clinic;
  });
}

export async function updateAdminClinic(
  db: PrismaClient,
  id: string,
  input: {
    facilityType?: FacilityType;
    organization?: Partial<{
      name: string;
      legalName: string | null;
      description: string | null;
      websiteUrl: string | null;
      gstin: string | null;
      registrationNumber: string | null;
      contactEmail: string | null;
      contactPhone: string | null;
    }>;
    slug?: string;
    landingTemplateId?: string | null;
  },
  actorId: string,
) {
  const existing = await db.clinic.findUnique({ where: { id } });
  if (!existing) {
    throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  }
  const org = input.organization ?? {};
  const clinic = await db.clinic.update({
    where: { id },
    data: {
      ...(input.facilityType ? { facilityType: input.facilityType } : {}),
      ...(org.name != null ? { name: org.name } : {}),
      ...(org.legalName !== undefined ? { legalName: org.legalName } : {}),
      ...(org.description !== undefined
        ? { description: org.description }
        : {}),
      ...(org.websiteUrl !== undefined ? { websiteUrl: org.websiteUrl } : {}),
      ...(org.gstin !== undefined ? { gstin: org.gstin } : {}),
      ...(org.registrationNumber !== undefined
        ? { registrationNumber: org.registrationNumber }
        : {}),
      ...(org.contactEmail !== undefined
        ? { contactEmail: org.contactEmail }
        : {}),
      ...(org.contactPhone !== undefined
        ? { contactPhone: org.contactPhone }
        : {}),
      ...(input.slug ? { slug: input.slug } : {}),
      ...(input.landingTemplateId !== undefined
        ? {
            landingTemplate:
              input.landingTemplateId == null
                ? { disconnect: true }
                : { connect: { id: input.landingTemplateId } },
          }
        : {}),
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.clinic_updated",
      entityType: "clinic",
      entityId: id,
      metadata: { fields: Object.keys(input) },
    },
  });
  return clinic;
}
