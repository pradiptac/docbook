import type {
  ClinicDocumentType,
  ClinicOnboardingStep,
  Prisma,
  PrismaClient,
  VerificationStatus,
} from "@docbook/database";
import type {
  ClinicBranchesInput,
  ClinicOrganizationInput,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { processImageUpload } from "../storage/images";
import { getObjectStore } from "../storage/object-store";
import {
  assertWithinLimit,
  ensureFreeSubscription,
} from "../subscriptions/service";
import { slugifyClinicName, withSlugSuffix } from "./slug";
import { rememberOldSlug } from "../profiles/public-slug";

const clinicInclude = {
  branches: { orderBy: [{ isPrimary: "desc" }, { name: "asc" }] },
  documents: true,
  departments: { include: { department: true } },
  landingTemplate: true,
  memberships: {
    include: {
      user: { select: { id: true, email: true, name: true, phone: true } },
    },
  },
} satisfies Prisma.ClinicInclude;

export type ClinicWithRelations = Prisma.ClinicGetPayload<{
  include: typeof clinicInclude;
}>;

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

function assertEditable(status: VerificationStatus) {
  if (status === "SUSPENDED") {
    throw new AuthorizationError(
      "CLINIC_SUSPENDED",
      "This clinic is suspended and cannot be edited.",
      403,
    );
  }
}

async function uniqueClinicSlug(
  db: PrismaClient,
  name: string,
  clinicId?: string,
) {
  const base = slugifyClinicName(name);
  const existing = await db.clinic.findUnique({ where: { slug: base } });
  if ((!existing || existing.id === clinicId) && base !== "settings") {
    return base;
  }
  const suffix = (clinicId ?? name).slice(-6).toLowerCase().replace(/\W/g, "");
  return withSlugSuffix(base, suffix || "org");
}

function branchSlug(name: string, index: number): string {
  const base = slugifyClinicName(name);
  return index === 0 ? base : withSlugSuffix(base, String(index + 1));
}

/** Returns the clinic this user owns (OWNER), or null. MVP: one owned clinic. */
export async function getOwnedClinic(
  db: PrismaClient,
  userId: string,
): Promise<ClinicWithRelations | null> {
  const membership = await db.clinicMembership.findFirst({
    where: { userId, role: "OWNER" },
    include: { clinic: { include: clinicInclude } },
    orderBy: { createdAt: "asc" },
  });
  return membership?.clinic ?? null;
}

/** Returns any clinic the user belongs to (OWNER or STAFF), preferring OWNER. */
export async function getMemberClinic(
  db: PrismaClient,
  userId: string,
): Promise<ClinicWithRelations | null> {
  const owned = await getOwnedClinic(db, userId);
  if (owned) return owned;
  const membership = await db.clinicMembership.findFirst({
    where: { userId },
    include: { clinic: { include: clinicInclude } },
    orderBy: { createdAt: "asc" },
  });
  return membership?.clinic ?? null;
}

export async function requireOwnedClinic(
  db: PrismaClient,
  userId: string,
): Promise<ClinicWithRelations> {
  const clinic = await getOwnedClinic(db, userId);
  if (!clinic) {
    throw new AuthorizationError(
      "CLINIC_NOT_FOUND",
      "Start clinic onboarding first.",
      404,
    );
  }
  return clinic;
}

/** Cross-tenant guard: actor must be OWNER of the clinic. */
export async function requireClinicOwnerAccess(
  db: PrismaClient,
  userId: string,
  clinicId: string,
): Promise<ClinicWithRelations> {
  const membership = await db.clinicMembership.findUnique({
    where: { clinicId_userId: { clinicId, userId } },
    include: { clinic: { include: clinicInclude } },
  });
  if (!membership || membership.role !== "OWNER") {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You cannot access another clinic's resource.",
      403,
    );
  }
  return membership.clinic;
}

/** Ensures exactly one owned Clinic + OWNER membership + CLINIC_OWNER role. */
export async function ensureOwnedClinic(
  db: PrismaClient,
  user: { id: string; name: string; email: string },
): Promise<ClinicWithRelations> {
  const existing = await getOwnedClinic(db, user.id);
  if (existing) return existing;

  const name = `${user.name}'s Clinic`;
  const slug = await uniqueClinicSlug(db, name);

  try {
    return await db.$transaction(async (tx) => {
      await tx.userRole.upsert({
        where: { userId_role: { userId: user.id, role: "CLINIC_OWNER" } },
        create: { userId: user.id, role: "CLINIC_OWNER" },
        update: {},
      });

      const created = await tx.clinic.create({
        data: {
          name,
          slug,
          contactEmail: user.email,
          onboardingStep: "ORGANIZATION",
          verificationStatus: "DRAFT",
          memberships: {
            create: { userId: user.id, role: "OWNER" },
          },
        },
        include: clinicInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "clinic.created",
          entityType: "clinic",
          entityId: created.id,
        },
      });

      return created;
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      const raced = await getOwnedClinic(db, user.id);
      if (raced) return raced;
    }
    throw error;
  }
}

export async function getPublicClinicBySlug(
  db: PrismaClient,
  slug: string,
): Promise<ClinicWithRelations | null> {
  return db.clinic.findFirst({
    where: { slug, verificationStatus: "APPROVED" },
    include: clinicInclude,
  });
}

export async function saveClinicOrganization(
  db: PrismaClient,
  userId: string,
  input: ClinicOrganizationInput,
): Promise<ClinicWithRelations> {
  const clinic = await requireOwnedClinic(db, userId);
  assertEditable(clinic.verificationStatus);

  // A chosen address stays; otherwise it follows the name and the old one redirects.
  const slug = clinic.slugChangedAt ? clinic.slug : await uniqueClinicSlug(db, input.name, clinic.id);
  const departmentIds = input.departmentIds ?? [];
  if (departmentIds.length > 0) {
    const found = await db.department.findMany({
      where: { id: { in: departmentIds }, isActive: true },
    });
    if (found.length !== new Set(departmentIds).size) {
      throw new AuthorizationError(
        "INVALID_DEPARTMENT",
        "One or more departments are invalid.",
        400,
      );
    }
  }

  return db.$transaction(async (tx) => {
    if (slug !== clinic.slug) await rememberOldSlug(tx, "clinic", clinic.slug, clinic.id);
    await tx.clinicDepartment.deleteMany({ where: { clinicId: clinic.id } });
    return tx.clinic.update({
      where: { id: clinic.id },
      data: {
        name: input.name,
        slug,
        legalName: input.legalName,
        description: input.description,
        gstin: input.gstin,
        registrationNumber: input.registrationNumber,
        contactEmail: input.contactEmail ?? clinic.contactEmail,
        contactPhone: input.contactPhone,
        websiteUrl: input.websiteUrl,
        onboardingStep:
          clinic.onboardingStep === "ORGANIZATION"
            ? "BRANCHES"
            : clinic.onboardingStep,
        departments:
          departmentIds.length > 0
            ? {
                create: departmentIds.map((departmentId) => ({ departmentId })),
              }
            : undefined,
      },
      include: clinicInclude,
    });
  });
}

export async function saveClinicBranches(
  db: PrismaClient,
  userId: string,
  input: ClinicBranchesInput,
): Promise<ClinicWithRelations> {
  const clinic = await requireOwnedClinic(db, userId);
  assertEditable(clinic.verificationStatus);

  await assertWithinLimit(
    db,
    { kind: "clinic", clinicId: clinic.id },
    "max_branches",
    input.branches.length,
  );

  const primaryIndex = input.branches.findIndex((b) => b.isPrimary);
  const resolvedPrimary = primaryIndex >= 0 ? primaryIndex : 0;

  return db.$transaction(async (tx) => {
    const existing = await tx.clinicBranch.findMany({
      where: { clinicId: clinic.id },
    });
    const bySlug = new Map(existing.map((b) => [b.slug, b]));
    const keptIds = new Set<string>();
    const usedSlugs = new Set<string>();

    for (let i = 0; i < input.branches.length; i += 1) {
      const branch = input.branches[i]!;
      let slug = branchSlug(branch.name, i);
      if (usedSlugs.has(slug)) {
        slug = withSlugSuffix(slug, String(i + 1));
      }
      usedSlugs.add(slug);

      const data = {
        name: branch.name,
        slug,
        addressLine1: branch.addressLine1,
        addressLine2: branch.addressLine2,
        city: branch.city,
        state: branch.state,
        pinCode: branch.pinCode,
        latitude: branch.latitude,
        longitude: branch.longitude,
        googleMapsUrl: branch.googleMapsUrl,
        contactPhone: branch.contactPhone,
        isPrimary: i === resolvedPrimary,
        isActive: branch.isActive ?? true,
      };

      const prior = bySlug.get(slug);
      if (prior) {
        // Preserve branch id so associations/appointments keep their FK.
        await tx.clinicBranch.update({
          where: { id: prior.id },
          data,
        });
        keptIds.add(prior.id);
      } else {
        const created = await tx.clinicBranch.create({
          data: { clinicId: clinic.id, ...data },
        });
        keptIds.add(created.id);
      }
    }

    // Soft-deactivate removed branches; hard-delete only if unused.
    for (const row of existing) {
      if (keptIds.has(row.id)) continue;
      const linked = await tx.clinicDoctorAssociation.count({
        where: { clinicBranchId: row.id },
      });
      const appts = await tx.appointment.count({
        where: { clinicBranchId: row.id },
      });
      if (linked > 0 || appts > 0) {
        await tx.clinicBranch.update({
          where: { id: row.id },
          data: { isActive: false, isPrimary: false },
        });
      } else {
        await tx.clinicBranch.delete({ where: { id: row.id } });
      }
    }

    return tx.clinic.update({
      where: { id: clinic.id },
      data: {
        onboardingStep:
          clinic.onboardingStep === "BRANCHES" ||
          clinic.onboardingStep === "ORGANIZATION"
            ? "DOCUMENTS"
            : clinic.onboardingStep,
      },
      include: clinicInclude,
    });
  });
}

export async function uploadClinicDocument(
  db: PrismaClient,
  userId: string,
  input: {
    type: ClinicDocumentType;
    fileName: string;
    contentType: string;
    body: Buffer;
  },
): Promise<ClinicWithRelations> {
  const clinic = await requireOwnedClinic(db, userId);
  assertEditable(clinic.verificationStatus);

  const isLogo = input.type === "LOGO";
  const isImageAsset =
    isLogo ||
    input.type === "CLINIC_PHOTO" ||
    input.contentType.startsWith("image/");

  let uploadBody = input.body;
  let uploadContentType = input.contentType;
  let uploadFileName = input.fileName;

  if (isImageAsset && input.contentType !== "application/pdf") {
    const processed = await processImageUpload(input.body, {
      maxEdge: isLogo ? 1024 : 2048,
    });
    uploadBody = processed.body;
    uploadContentType = processed.contentType;
    const ext =
      processed.contentType === "image/png"
        ? "png"
        : processed.contentType === "image/webp"
          ? "webp"
          : "jpg";
    uploadFileName = input.fileName.replace(/\.[^.]+$/, "") + `.${ext}`;
  } else {
    if (!ALLOWED_TYPES.has(input.contentType)) {
      throw new AuthorizationError(
        "INVALID_FILE_TYPE",
        "Only JPEG, PNG, WebP, or PDF files are allowed.",
        400,
      );
    }
    if (input.body.byteLength === 0 || input.body.byteLength > MAX_UPLOAD_BYTES) {
      throw new AuthorizationError(
        "INVALID_FILE_SIZE",
        "File must be between 1 byte and 5MB.",
        400,
      );
    }
  }

  const store = getObjectStore();
  const previousLogoKey = isLogo ? clinic.logoObjectKey : null;
  const stored = await store.put({
    folder: `clinics/${clinic.id}`,
    fileName: uploadFileName,
    contentType: uploadContentType,
    body: uploadBody,
  });

  const updated = await db.$transaction(async (tx) => {
    if (isLogo) {
      await tx.clinicDocument.deleteMany({
        where: { clinicId: clinic.id, type: "LOGO" },
      });
    }

    await tx.clinicDocument.create({
      data: {
        clinicId: clinic.id,
        type: input.type,
        fileName: uploadFileName,
        contentType: stored.contentType,
        sizeBytes: stored.sizeBytes,
        objectKey: stored.objectKey,
        isPrivate: !isLogo,
      },
    });

    return tx.clinic.update({
      where: { id: clinic.id },
      data: {
        logoObjectKey: isLogo ? stored.objectKey : clinic.logoObjectKey,
        onboardingStep:
          clinic.onboardingStep === "DOCUMENTS" ||
          clinic.onboardingStep === "REVIEW" ||
          clinic.onboardingStep === "SUBMITTED"
            ? "REVIEW"
            : clinic.onboardingStep,
      },
      include: clinicInclude,
    });
  });

  if (previousLogoKey && previousLogoKey !== stored.objectKey) {
    await store.delete(previousLogoKey);
  }

  return updated;
}

export function canSubmitClinic(clinic: ClinicWithRelations): {
  ok: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  if (!clinic.name?.trim()) missing.push("name");
  if (!clinic.contactEmail && !clinic.contactPhone) {
    missing.push("contactEmailOrPhone");
  }
  if (clinic.branches.length === 0) missing.push("branches");
  else if (
    clinic.branches.some(
      (b) => b.latitude == null || b.longitude == null || !b.googleMapsUrl,
    )
  ) {
    missing.push("branchGoogleMapsLocation");
  }
  const hasGstOrLicense = clinic.documents.some(
    (d) => d.type === "GST_CERTIFICATE" || d.type === "TRADE_LICENSE",
  );
  if (!hasGstOrLicense) missing.push("gstOrTradeLicenseDocument");
  return { ok: missing.length === 0, missing };
}

export async function submitClinicForReview(
  db: PrismaClient,
  userId: string,
): Promise<ClinicWithRelations> {
  const clinic = await requireOwnedClinic(db, userId);
  assertEditable(clinic.verificationStatus);

  const check = canSubmitClinic(clinic);
  if (!check.ok) {
    throw new AuthorizationError(
      "ONBOARDING_INCOMPLETE",
      `Complete required fields before submitting: ${check.missing.join(", ")}`,
      400,
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.clinic.update({
      where: { id: clinic.id },
      data: {
        verificationStatus: "PENDING",
        onboardingStep: "SUBMITTED",
        submittedAt: new Date(),
        rejectionReason: null,
      },
      include: clinicInclude,
    });

    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "clinic.submitted_for_review",
        entityType: "clinic",
        entityId: clinic.id,
      },
    });

    return updated;
  });
}

/** Admin/dev helper for tests — approve a clinic without admin UI yet. */
export async function setClinicVerificationStatus(
  db: PrismaClient,
  clinicId: string,
  status: VerificationStatus,
  actorId?: string,
  rejectionReason?: string,
): Promise<ClinicWithRelations> {
  const updated = await db.$transaction(async (tx) => {
    const row = await tx.clinic.update({
      where: { id: clinicId },
      data: {
        verificationStatus: status,
        reviewedAt: new Date(),
        rejectionReason:
          status === "REJECTED" ? rejectionReason ?? "Rejected" : null,
      },
      include: clinicInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: `clinic.verification_${status.toLowerCase()}`,
        entityType: "clinic",
        entityId: clinicId,
        metadata: rejectionReason ? { rejectionReason } : undefined,
      },
    });
    return row;
  });

  if (status === "APPROVED") {
    await ensureFreeSubscription(
      db,
      { kind: "clinic", clinicId },
      actorId,
    );
  }

  return updated;
}

export function toClinicDto(
  clinic: ClinicWithRelations,
  opts?: { public?: boolean },
) {
  const isPublic = opts?.public === true;
  const owner = clinic.memberships.find((m) => m.role === "OWNER");

  return {
    id: clinic.id,
    name: clinic.name,
    slug: clinic.slug,
    legalName: clinic.legalName,
    description: clinic.description,
    gstin: isPublic ? undefined : clinic.gstin,
    registrationNumber: isPublic ? undefined : clinic.registrationNumber,
    contactEmail: clinic.contactEmail,
    contactPhone: clinic.contactPhone,
    websiteUrl: clinic.websiteUrl,
    onboardingStep: isPublic ? undefined : clinic.onboardingStep,
    verificationStatus: clinic.verificationStatus,
    rejectionReason: isPublic ? undefined : clinic.rejectionReason,
    submittedAt: clinic.submittedAt,
    hasLogo: Boolean(clinic.logoObjectKey),
    brandPrimaryColor: clinic.brandPrimaryColor,
    brandAccentColor: clinic.brandAccentColor,
    departments: (clinic.departments ?? []).map((d) => ({
      id: d.department.id,
      name: d.department.name,
      slug: d.department.slug,
    })),
    branches: clinic.branches
      .filter((b) => (isPublic ? b.isActive : true))
      .map((b) => ({
        id: b.id,
        name: b.name,
        slug: b.slug,
        addressLine1: b.addressLine1,
        addressLine2: b.addressLine2,
        city: b.city,
        state: b.state,
        pinCode: b.pinCode,
        latitude: b.latitude,
        longitude: b.longitude,
        googleMapsUrl: b.googleMapsUrl,
        contactPhone: b.contactPhone,
        isPrimary: b.isPrimary,
        isActive: b.isActive,
      })),
    documents: isPublic
      ? []
      : clinic.documents.map((d) => ({
          id: d.id,
          type: d.type,
          fileName: d.fileName,
          contentType: d.contentType,
          sizeBytes: d.sizeBytes,
          isPrivate: d.isPrivate,
          createdAt: d.createdAt,
        })),
    owner: isPublic
      ? undefined
      : owner
        ? {
            id: owner.user.id,
            email: owner.user.email,
            name: owner.user.name,
            phone: owner.user.phone,
          }
        : undefined,
  };
}

export type { ClinicOnboardingStep };
