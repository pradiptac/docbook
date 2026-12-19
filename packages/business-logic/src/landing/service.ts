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
  _count: { doctors: number; clinics: number; cmsPages: number };
};

export type CmsPageCategory = "home" | "general" | "landing";

export type CmsSeoFields = {
  title: string;
  description: string;
  ogImageUrl: string | null;
  path: string;
};

/** Public URL path for a CMS page (home → `/`, general → `/pages/[slug]`). */
export function cmsPagePublicPath(
  page: Pick<{ slug: string; category: string }, "slug" | "category">,
): string {
  if (page.category === "home" || page.slug === "frontpage") return "/";
  return `/pages/${page.slug}`;
}

export function stripHtmlToText(html: string, max = 160): string {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

/** Resolve indexable title/description/OG image, falling back from page content. */
export function resolveCmsSeoFields(
  page: Pick<
    CmsPage,
    "slug" | "category" | "title" | "seoTitle" | "seoDescription" | "ogImageUrl" | "bodyHtml"
  >,
): CmsSeoFields {
  const path = cmsPagePublicPath(page);
  const title = page.seoTitle?.trim() || page.title;
  const fromBody = page.bodyHtml ? stripHtmlToText(page.bodyHtml) : "";
  const description =
    page.seoDescription?.trim() ||
    fromBody ||
    `${page.title} — book care on Docbook.`;
  return {
    title,
    description,
    ogImageUrl: page.ogImageUrl?.trim() || null,
    path,
  };
}

export async function syncCmsPageToSeoTable(
  db: PrismaClient,
  page: CmsPage,
): Promise<CmsSeoFields> {
  const seo = resolveCmsSeoFields(page);
  // Page-builder pages can opt out of search engines.
  const noIndex =
    (page.publishedData as { builder?: { seo?: { noindex?: unknown } } } | null)?.builder?.seo?.noindex === true;
  await db.seoPage.upsert({
    where: { path: seo.path },
    create: {
      path: seo.path,
      title: seo.title,
      description: seo.description,
      noIndex,
    },
    update: {
      title: seo.title,
      description: seo.description,
      noIndex,
    },
  });
  return seo;
}

export async function listLandingTemplates(
  db: PrismaClient,
  targetType?: LandingTargetType,
): Promise<LandingTemplateWithCounts[]> {
  return db.landingTemplate.findMany({
    where: targetType ? { targetType } : undefined,
    orderBy: [{ targetType: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { doctors: true, clinics: true, cmsPages: true } },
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
        category: "home",
        status: "DRAFT",
        draftData: DEFAULT_FRONTPAGE,
        bodyHtml: "",
      },
    });
  } else if (page.category !== "home") {
    page = await db.cmsPage.update({
      where: { id: page.id },
      data: { category: "home" },
    });
  }
  return page;
}

export async function saveFrontpageDraft(
  db: PrismaClient,
  draftData: unknown,
  actorId: string,
  extras?: {
    bodyHtml?: string | null;
    landingTemplateId?: string | null;
    seoTitle?: string | null;
    seoDescription?: string | null;
    ogImageUrl?: string | null;
  },
): Promise<CmsPage> {
  const page = await getFrontpageCms(db);
  const bodyHtml =
    extras?.bodyHtml !== undefined
      ? extras.bodyHtml
      : ((draftData as { bodyHtml?: string } | null)?.bodyHtml ?? page.bodyHtml);
  const mergedDraft = {
    ...(typeof draftData === "object" && draftData !== null
      ? (draftData as Record<string, unknown>)
      : {}),
    ...(bodyHtml != null ? { bodyHtml } : {}),
  };
  const updated = await db.cmsPage.update({
    where: { id: page.id },
    data: {
      draftData: mergedDraft as never,
      bodyHtml: bodyHtml ?? null,
      category: "home",
      ...(extras?.landingTemplateId !== undefined
        ? { landingTemplateId: extras.landingTemplateId }
        : {}),
      ...(extras?.seoTitle !== undefined ? { seoTitle: extras.seoTitle } : {}),
      ...(extras?.seoDescription !== undefined
        ? { seoDescription: extras.seoDescription }
        : {}),
      ...(extras?.ogImageUrl !== undefined
        ? { ogImageUrl: extras.ogImageUrl }
        : {}),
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
  const seo = resolveCmsSeoFields(page);
  const publishedPayload = {
    ...(typeof page.draftData === "object" && page.draftData !== null
      ? (page.draftData as Record<string, unknown>)
      : {}),
    bodyHtml: page.bodyHtml ?? "",
  };
  const updated = await db.cmsPage.update({
    where: { id: page.id },
    data: {
      publishedData: publishedPayload as never,
      seoTitle: seo.title,
      seoDescription: seo.description,
      status: "PUBLISHED",
      version: { increment: 1 },
      publishedAt: new Date(),
      updatedById: actorId,
    },
  });
  await syncCmsPageToSeoTable(db, updated);
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.cms_frontpage_published",
      entityType: "cms_page",
      entityId: page.id,
      metadata: { version: updated.version, path: seo.path },
    },
  });
  return updated;
}

export async function resetFrontpageDraft(
  db: PrismaClient,
  actorId: string,
): Promise<CmsPage> {
  return saveFrontpageDraft(db, DEFAULT_FRONTPAGE, actorId, { bodyHtml: "" });
}

export async function listCmsPages(
  db: PrismaClient,
  category?: CmsPageCategory,
): Promise<CmsPage[]> {
  return db.cmsPage.findMany({
    where: category ? { category } : undefined,
    orderBy: [{ category: "asc" }, { title: "asc" }],
  });
}

export async function getCmsPageBySlug(
  db: PrismaClient,
  slug: string,
): Promise<CmsPage | null> {
  return db.cmsPage.findUnique({ where: { slug } });
}

export async function createCmsPage(
  db: PrismaClient,
  input: {
    slug: string;
    title: string;
    category: CmsPageCategory;
    bodyHtml?: string | null;
    landingTemplateId?: string | null;
    seoTitle?: string | null;
    seoDescription?: string | null;
    ogImageUrl?: string | null;
  },
  actorId: string,
): Promise<CmsPage> {
  const existing = await db.cmsPage.findUnique({ where: { slug: input.slug } });
  if (existing) {
    throw new AuthorizationError(
      "CMS_PAGE_EXISTS",
      "A page with this slug already exists.",
      409,
    );
  }
  if (input.landingTemplateId) {
    const tpl = await db.landingTemplate.findUnique({
      where: { id: input.landingTemplateId },
    });
    const expected =
      input.category === "home"
        ? "HOME"
        : input.category === "general"
          ? "GENERAL"
          : null;
    if (
      !tpl ||
      (expected && tpl.targetType !== expected) ||
      !tpl.isEnabled
    ) {
      throw new AuthorizationError(
        "INVALID_TEMPLATE",
        "Template must match the page category and be enabled.",
        400,
      );
    }
  }

  const draftData = {
    bodyHtml: input.bodyHtml ?? "",
  };
  const draftSeoTitle = input.seoTitle?.trim() || input.title;
  const draftSeoDescription =
    input.seoDescription?.trim() ||
    (input.bodyHtml ? stripHtmlToText(input.bodyHtml) : "") ||
    `${input.title} — book care on Docbook.`;
  const page = await db.cmsPage.create({
    data: {
      slug: input.slug,
      title: input.title,
      category: input.category,
      status: "DRAFT",
      draftData,
      bodyHtml: input.bodyHtml ?? "",
      landingTemplateId: input.landingTemplateId ?? null,
      seoTitle: draftSeoTitle,
      seoDescription: draftSeoDescription,
      ogImageUrl: input.ogImageUrl ?? null,
      updatedById: actorId,
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.cms_page_created",
      entityType: "cms_page",
      entityId: page.id,
      metadata: {
        slug: page.slug,
        category: page.category,
        path: cmsPagePublicPath(page),
      },
    },
  });
  return page;
}

export async function saveCmsPageDraft(
  db: PrismaClient,
  slug: string,
  input: {
    title?: string;
    draftData?: unknown;
    bodyHtml?: string | null;
    landingTemplateId?: string | null;
    seoTitle?: string | null;
    seoDescription?: string | null;
    ogImageUrl?: string | null;
  },
  actorId: string,
): Promise<CmsPage> {
  const page = await db.cmsPage.findUnique({ where: { slug } });
  if (!page) {
    throw new AuthorizationError("CMS_PAGE_NOT_FOUND", "CMS page not found.", 404);
  }

  if (input.landingTemplateId) {
    const tpl = await db.landingTemplate.findUnique({
      where: { id: input.landingTemplateId },
    });
    const expected =
      page.category === "home"
        ? "HOME"
        : page.category === "general"
          ? "GENERAL"
          : null;
    if (
      !tpl ||
      (expected && tpl.targetType !== expected) ||
      !tpl.isEnabled
    ) {
      throw new AuthorizationError(
        "INVALID_TEMPLATE",
        "Template must match the page category and be enabled.",
        400,
      );
    }
  }

  const bodyHtml =
    input.bodyHtml !== undefined ? input.bodyHtml : page.bodyHtml;
  const baseDraft =
    typeof page.draftData === "object" && page.draftData !== null
      ? (page.draftData as Record<string, unknown>)
      : {};
  const nextDraft = {
    ...baseDraft,
    ...(typeof input.draftData === "object" && input.draftData !== null
      ? (input.draftData as Record<string, unknown>)
      : {}),
    ...(bodyHtml != null ? { bodyHtml } : {}),
  };

  const updated = await db.cmsPage.update({
    where: { id: page.id },
    data: {
      ...(input.title != null ? { title: input.title } : {}),
      draftData: nextDraft as never,
      bodyHtml: bodyHtml ?? null,
      ...(input.landingTemplateId !== undefined
        ? { landingTemplateId: input.landingTemplateId }
        : {}),
      ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
      ...(input.seoDescription !== undefined
        ? { seoDescription: input.seoDescription }
        : {}),
      ...(input.ogImageUrl !== undefined ? { ogImageUrl: input.ogImageUrl } : {}),
      updatedById: actorId,
      status: "DRAFT",
    },
  });
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.cms_page_draft_saved",
      entityType: "cms_page",
      entityId: page.id,
      metadata: { slug, path: cmsPagePublicPath(updated) },
    },
  });
  return updated;
}

export async function publishCmsPage(
  db: PrismaClient,
  slug: string,
  actorId: string,
): Promise<CmsPage> {
  const page = await db.cmsPage.findUnique({ where: { slug } });
  if (!page) {
    throw new AuthorizationError("CMS_PAGE_NOT_FOUND", "CMS page not found.", 404);
  }
  const seo = resolveCmsSeoFields(page);
  const publishedPayload = {
    ...(typeof page.draftData === "object" && page.draftData !== null
      ? (page.draftData as Record<string, unknown>)
      : {}),
    bodyHtml: page.bodyHtml ?? "",
  };
  const updated = await db.cmsPage.update({
    where: { id: page.id },
    data: {
      publishedData: publishedPayload as never,
      seoTitle: seo.title,
      seoDescription: seo.description,
      status: "PUBLISHED",
      version: { increment: 1 },
      publishedAt: new Date(),
      updatedById: actorId,
    },
  });
  await syncCmsPageToSeoTable(db, updated);
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.cms_page_published",
      entityType: "cms_page",
      entityId: page.id,
      metadata: { slug, version: updated.version, path: seo.path },
    },
  });
  return updated;
}

/** Published CMS page for public rendering (null when draft-only / missing). */
export async function getPublishedCmsPage(
  db: PrismaClient,
  slug: string,
): Promise<CmsPage | null> {
  const page = await db.cmsPage.findUnique({ where: { slug } });
  // A published page stays live while newer draft edits are pending
  // (status flips to DRAFT on save, publishedData keeps the live copy).
  if (!page || !page.publishedData) return null;
  return page;
}
