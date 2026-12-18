import type {
  CmsPage,
  LandingTargetType,
  LandingTemplate,
  PrismaClient,
} from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";

export type LandingTemplateConfig = {
  heroStyle?: "classic" | "split" | "editorial" | "compact";
  density?: "comfortable" | "compact";
  sections?: Array<{ id: string; enabled: boolean }>;
};

export type LandingTemplateWithCounts = LandingTemplate & {
  _count: { doctors: number; clinics: number };
};

export async function listLandingTemplates(
  db: PrismaClient,
  targetType?: LandingTargetType,
): Promise<LandingTemplateWithCounts[]> {
  return db.landingTemplate.findMany({
    where: targetType ? { targetType } : undefined,
    orderBy: [{ targetType: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { doctors: true, clinics: true } },
    },
  });
}

export async function getLandingTemplateByKey(
  db: PrismaClient,
  key: string,
): Promise<LandingTemplate | null> {
  return db.landingTemplate.findUnique({ where: { key } });
}

export async function resolveLandingTemplate(
  db: PrismaClient,
  opts: {
    targetType: LandingTargetType;
    landingTemplateId?: string | null;
    previewKey?: string | null;
  },
): Promise<LandingTemplate | null> {
  if (opts.previewKey) {
    const preview = await db.landingTemplate.findUnique({
      where: { key: opts.previewKey },
    });
    if (preview && preview.targetType === opts.targetType && preview.isEnabled) {
      return preview;
    }
  }

  if (opts.landingTemplateId) {
    const assigned = await db.landingTemplate.findUnique({
      where: { id: opts.landingTemplateId },
    });
    if (
      assigned &&
      assigned.targetType === opts.targetType &&
      assigned.isEnabled
    ) {
      return assigned;
    }
  }

  const fallback = await db.landingTemplate.findFirst({
    where: {
      targetType: opts.targetType,
      isEnabled: true,
      isDefault: true,
    },
  });
  if (fallback) return fallback;

  return db.landingTemplate.findFirst({
    where: { targetType: opts.targetType, isEnabled: true },
    orderBy: { sortOrder: "asc" },
  });
}

export async function updateLandingTemplate(
  db: PrismaClient,
  id: string,
  input: {
    name?: string;
    description?: string | null;
    isEnabled?: boolean;
    config?: LandingTemplateConfig;
    sortOrder?: number;
  },
  actorId: string,
): Promise<LandingTemplate> {
  const existing = await db.landingTemplate.findUnique({ where: { id } });
  if (!existing) {
    throw new AuthorizationError(
      "LANDING_TEMPLATE_NOT_FOUND",
      "Landing template not found.",
      404,
    );
  }
  if (input.isEnabled === false && existing.isDefault) {
    throw new AuthorizationError(
      "DEFAULT_TEMPLATE_REQUIRED",
      "Disable another template as default first.",
      400,
    );
  }

  const row = await db.landingTemplate.update({
    where: { id },
    data: {
      ...(input.name != null ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
      ...(input.config !== undefined ? { config: input.config } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      updatedById: actorId,
    },
  });

  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.landing_template_updated",
      entityType: "landing_template",
      entityId: id,
      metadata: { fields: Object.keys(input) },
    },
  });
  return row;
}

export async function setDefaultLandingTemplate(
  db: PrismaClient,
  id: string,
  actorId: string,
): Promise<LandingTemplate> {
  const existing = await db.landingTemplate.findUnique({ where: { id } });
  if (!existing) {
    throw new AuthorizationError(
      "LANDING_TEMPLATE_NOT_FOUND",
      "Landing template not found.",
      404,
    );
  }
  if (!existing.isEnabled) {
    throw new AuthorizationError(
      "TEMPLATE_DISABLED",
      "Enable the template before setting it as default.",
      400,
    );
  }

  await db.$transaction(async (tx) => {
    await tx.landingTemplate.updateMany({
      where: { targetType: existing.targetType, isDefault: true },
      data: { isDefault: false },
    });
    await tx.landingTemplate.update({
      where: { id },
      data: { isDefault: true, updatedById: actorId },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "admin.landing_template_default_changed",
        entityType: "landing_template",
        entityId: id,
        metadata: { targetType: existing.targetType, key: existing.key },
      },
    });
  });

  return db.landingTemplate.findUniqueOrThrow({ where: { id } });
}

export async function assignDoctorLandingTemplate(
  db: PrismaClient,
  doctorId: string,
  landingTemplateId: string | null,
  actorId: string,
  overrides?: unknown,
): Promise<{ id: string; landingTemplateId: string | null }> {
  const doctor = await db.doctorProfile.findUnique({ where: { id: doctorId } });
  if (!doctor) {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor not found.", 404);
  }
  if (landingTemplateId) {
    const tpl = await db.landingTemplate.findUnique({
      where: { id: landingTemplateId },
    });
    if (!tpl || tpl.targetType !== "DOCTOR") {
      throw new AuthorizationError(
        "INVALID_TEMPLATE",
        "Template must be a doctor landing template.",
        400,
      );
    }
  }
  const updated = await db.doctorProfile.update({
    where: { id: doctorId },
    data: {
      landingTemplateId,
      ...(overrides !== undefined
        ? { landingTemplateOverrides: overrides as never }
        : {}),
    },
    select: { id: true, landingTemplateId: true },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.doctor_template_assigned",
      entityType: "doctor_profile",
      entityId: doctorId,
      metadata: { landingTemplateId },
    },
  });
  return updated;
}

export async function assignClinicLandingTemplate(
  db: PrismaClient,
  clinicId: string,
  landingTemplateId: string | null,
  actorId: string,
  overrides?: unknown,
): Promise<{ id: string; landingTemplateId: string | null }> {
  const clinic = await db.clinic.findUnique({ where: { id: clinicId } });
  if (!clinic) {
    throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  }
  if (landingTemplateId) {
    const tpl = await db.landingTemplate.findUnique({
      where: { id: landingTemplateId },
    });
    if (!tpl || tpl.targetType !== "CLINIC") {
      throw new AuthorizationError(
        "INVALID_TEMPLATE",
        "Template must be a clinic landing template.",
        400,
      );
    }
  }
  const updated = await db.clinic.update({
    where: { id: clinicId },
    data: {
      landingTemplateId,
      ...(overrides !== undefined
        ? { landingTemplateOverrides: overrides as never }
        : {}),
    },
    select: { id: true, landingTemplateId: true },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.clinic_template_assigned",
      entityType: "clinic",
      entityId: clinicId,
      metadata: { landingTemplateId },
    },
  });
  return updated;
}

const DEFAULT_FRONTPAGE = {
  blocks: [
    { id: "hero", enabled: true, order: 0 },
    { id: "specialities", enabled: true, order: 1 },
    { id: "cities", enabled: true, order: 2 },
    { id: "howItWorks", enabled: true, order: 3 },
    { id: "cta", enabled: true, order: 4 },
  ],
  hero: {
    eyebrow: { en: "" },
    headline: { en: "" },
    subheadline: { en: "" },
  },
};

export async function getFrontpageCms(db: PrismaClient): Promise<CmsPage> {
  let page = await db.cmsPage.findUnique({ where: { slug: "frontpage" } });
  if (!page) {
    page = await db.cmsPage.create({
      data: {
        slug: "frontpage",
        title: "Frontpage",
        status: "DRAFT",
        draftData: DEFAULT_FRONTPAGE,
      },
    });
  }
  return page;
}

export async function saveFrontpageDraft(
  db: PrismaClient,
  draftData: unknown,
  actorId: string,
): Promise<CmsPage> {
  const page = await getFrontpageCms(db);
  const updated = await db.cmsPage.update({
    where: { id: page.id },
    data: {
      draftData: draftData as never,
      updatedById: actorId,
      status: "DRAFT",
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.cms_frontpage_draft_saved",
      entityType: "cms_page",
      entityId: page.id,
    },
  });
  return updated;
}

export async function publishFrontpage(
  db: PrismaClient,
  actorId: string,
): Promise<CmsPage> {
  const page = await getFrontpageCms(db);
  const updated = await db.cmsPage.update({
    where: { id: page.id },
    data: {
      publishedData: page.draftData as never,
      status: "PUBLISHED",
      version: { increment: 1 },
      publishedAt: new Date(),
      updatedById: actorId,
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.cms_frontpage_published",
      entityType: "cms_page",
      entityId: page.id,
      metadata: { version: updated.version },
    },
  });
  return updated;
}

export async function resetFrontpageDraft(
  db: PrismaClient,
  actorId: string,
): Promise<CmsPage> {
  return saveFrontpageDraft(db, DEFAULT_FRONTPAGE, actorId);
}
