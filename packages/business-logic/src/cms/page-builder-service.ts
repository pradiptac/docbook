import { Prisma, type CmsPage, type PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { syncCmsPageToSeoTable, getFrontpageCms } from "../landing/service";
import {
  CITY_TEMPLATE_SLUG,
  ensureCityTemplatePage,
  pushSharedSections,
  resolveSharedSections,
  sanitizeDoc,
} from "./page-builder-extras";
import {
  checkDoc,
  defaultHomeDoc,
  normalizeDoc,
  STARTER_TEMPLATES,
  type PageDoc,
} from "./page-builder";

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

type Json = Record<string, unknown>;

function asObj(v: unknown): Json {
  return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Json) : {};
}

/** Builder document for a page; older pages get one built from their HTML body. */
export function draftDocOf(page: CmsPage): PageDoc {
  const draft = asObj(page.draftData);
  if (draft.builder) return normalizeDoc(draft.builder);
  return legacyDoc(page, page.bodyHtml ?? (draft.bodyHtml as string | undefined) ?? "");
}

export function publishedDocOf(page: CmsPage): PageDoc | null {
  const pub = asObj(page.publishedData);
  if (pub.builder) return normalizeDoc(pub.builder);
  if (!page.publishedData) return null;
  return legacyDoc(page, (pub.bodyHtml as string | undefined) ?? "");
}

function legacyDoc(page: CmsPage, html: string): PageDoc {
  if (page.category === "home") return defaultHomeDoc(html);
  const doc = STARTER_TEMPLATES.find((t) => t.id === "article")!.build();
  const hero = doc.sections.find((s) => s.type === "hero");
  if (hero) hero.props.headline = { en: page.title };
  const body = doc.sections.find((s) => s.type === "richText");
  if (body) body.props.html = html ? { en: html } : {};
  return doc;
}

export type BuilderPageState = {
  page: Pick<
    CmsPage,
    "id" | "slug" | "title" | "category" | "status" | "version" | "publishedAt" | "updatedAt" | "scheduledAt" | "seoTitle" | "seoDescription" | "ogImageUrl"
  >;
  draft: PageDoc;
  hasUnpublishedChanges: boolean;
  isPublished: boolean;
};

function sameDoc(a: PageDoc | null, b: PageDoc | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

async function loadPage(db: PrismaClient, slug: string): Promise<CmsPage> {
  if (slug === "frontpage") return getFrontpageCms(db);
  if (slug === CITY_TEMPLATE_SLUG) return ensureCityTemplatePage(db);
  const page = await db.cmsPage.findUnique({ where: { slug } });
  if (!page) throw new AuthorizationError("CMS_PAGE_NOT_FOUND", "Page not found.", 404);
  return page;
}

function toState(page: CmsPage): BuilderPageState {
  const draft = draftDocOf(page);
  const published = publishedDocOf(page);
  return {
    page: {
      id: page.id,
      slug: page.slug,
      title: page.title,
      category: page.category,
      status: page.status,
      version: page.version,
      publishedAt: page.publishedAt,
      updatedAt: page.updatedAt,
      scheduledAt: page.scheduledAt,
      seoTitle: page.seoTitle,
      seoDescription: page.seoDescription,
      ogImageUrl: page.ogImageUrl,
    },
    draft,
    hasUnpublishedChanges: !sameDoc(draft, published),
    isPublished: page.publishedData != null,
  };
}

export async function getBuilderPage(db: PrismaClient, slug: string): Promise<BuilderPageState> {
  let page = await applyDueSchedule(db, await loadPage(db, slug));
  if (!asObj(page.draftData).builder) {
    // First open: store the converted page so section ids stay stable
    // between the editor and its preview.
    const doc = draftDocOf(page);
    page = await db.cmsPage.update({
      where: { id: page.id },
      data: { draftData: { ...asObj(page.draftData), builder: doc } as unknown as Prisma.InputJsonValue },
    });
  }
  return toState(page);
}

/** Save the editor's draft. `expectedUpdatedAt` guards against two admins overwriting each other. */
export async function saveBuilderDraft(
  db: PrismaClient,
  input: { slug: string; doc: unknown; actorId: string; expectedUpdatedAt?: string | null },
): Promise<BuilderPageState> {
  const page = await loadPage(db, input.slug);
  if (
    input.expectedUpdatedAt &&
    Math.abs(page.updatedAt.getTime() - Date.parse(input.expectedUpdatedAt)) > 1 &&
    page.updatedById &&
    page.updatedById !== input.actorId
  ) {
    throw new AuthorizationError(
      "CMS_EDIT_CONFLICT",
      "Someone else saved this page while you were editing. Reload to see their changes.",
      409,
    );
  }
  const doc = sanitizeDoc(normalizeDoc(input.doc));
  const draft = { ...asObj(page.draftData), builder: doc };
  const updated = await db.cmsPage.update({
    where: { id: page.id },
    data: { draftData: draft as Prisma.InputJsonValue, updatedById: input.actorId },
  });
  return toState(updated);
}

/** Update page title and SEO fields shown in the builder's page settings. */
export async function saveBuilderPageSettings(
  db: PrismaClient,
  input: {
    slug: string;
    actorId: string;
    title?: string;
    seoTitle?: string | null;
    seoDescription?: string | null;
    ogImageUrl?: string | null;
  },
): Promise<BuilderPageState> {
  const page = await loadPage(db, input.slug);
  const clean = (v: string | null | undefined, max: number) =>
    v === undefined ? undefined : v === null ? null : v.trim().slice(0, max) || null;
  const og = clean(input.ogImageUrl, 500);
  if (og && !og.startsWith("/") && !/^https:\/\//.test(og)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Share image must be an https:// link or an uploaded image.", 400);
  }
  const updated = await db.cmsPage.update({
    where: { id: page.id },
    data: {
      ...(input.title !== undefined && input.title.trim() ? { title: input.title.trim().slice(0, 120) } : {}),
      ...(input.seoTitle !== undefined ? { seoTitle: clean(input.seoTitle, 70) } : {}),
      ...(input.seoDescription !== undefined ? { seoDescription: clean(input.seoDescription, 170) } : {}),
      ...(input.ogImageUrl !== undefined ? { ogImageUrl: og } : {}),
      updatedById: input.actorId,
    },
  });
  if (updated.publishedData && updated.category !== "template") await syncCmsPageToSeoTable(db, updated);
  return toState(updated);
}

async function snapshot(
  db: PrismaClient | Prisma.TransactionClient,
  pageId: string,
  kind: "publish" | "manual" | "restore",
  doc: PageDoc,
  actorId: string | null,
  note?: string | null,
) {
  await db.cmsPageRevision.create({
    data: {
      pageId,
      kind,
      note: note?.trim().slice(0, 140) || null,
      data: doc as unknown as Prisma.InputJsonValue,
      createdById: actorId,
    },
  });
}

async function publishDoc(
  db: PrismaClient,
  page: CmsPage,
  doc: PageDoc,
  actorId: string | null,
  note?: string | null,
): Promise<CmsPage> {
  const errors = checkDoc(doc).filter((i) => i.level === "error");
  if (errors.length) {
    throw new AuthorizationError("CMS_PAGE_INVALID", errors.map((e) => e.message).join(" "), 400);
  }
  const published = { ...asObj(page.publishedData), builder: doc };
  const updated = await db.$transaction(async (tx) => {
    const u = await tx.cmsPage.update({
      where: { id: page.id },
      data: {
        publishedData: published as Prisma.InputJsonValue,
        status: "PUBLISHED",
        version: { increment: 1 },
        publishedAt: new Date(),
        scheduledAt: null,
        scheduledData: Prisma.DbNull,
        scheduledById: null,
        ...(actorId ? { updatedById: actorId } : {}),
      },
    });
    await snapshot(tx, page.id, "publish", doc, actorId, note);
    await pushSharedSections(tx, doc, actorId);
    await tx.auditLog.create({
      data: {
        actorId,
        action: "admin.cms_builder_published",
        entityType: "cms_page",
        entityId: page.id,
        metadata: { slug: page.slug, version: u.version, sections: doc.sections.length },
      },
    });
    return u;
  });
  // Template pages have no address of their own.
  if (updated.category !== "template") await syncCmsPageToSeoTable(db, updated);
  return updated;
}

export async function publishBuilderPage(
  db: PrismaClient,
  input: { slug: string; actorId: string; note?: string | null },
): Promise<BuilderPageState> {
  const page = await loadPage(db, input.slug);
  const updated = await publishDoc(db, page, draftDocOf(page), input.actorId, input.note);
  return toState(updated);
}

/** Queue the current draft to go live at `at` (or clear the schedule with null). */
export async function scheduleBuilderPublish(
  db: PrismaClient,
  input: { slug: string; actorId: string; at: string | null },
): Promise<BuilderPageState> {
  const page = await loadPage(db, input.slug);
  if (input.at === null) {
    const u = await db.cmsPage.update({
      where: { id: page.id },
      data: { scheduledAt: null, scheduledData: Prisma.DbNull, scheduledById: null },
    });
    return toState(u);
  }
  const when = new Date(input.at);
  if (!Number.isFinite(when.getTime()) || when.getTime() < Date.now() + 60_000) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose a time at least a minute from now.", 400);
  }
  const doc = draftDocOf(page);
  const errors = checkDoc(doc).filter((i) => i.level === "error");
  if (errors.length) throw new AuthorizationError("CMS_PAGE_INVALID", errors[0]!.message, 400);
  const u = await db.cmsPage.update({
    where: { id: page.id },
    data: {
      scheduledAt: when,
      scheduledData: doc as unknown as Prisma.InputJsonValue,
      scheduledById: input.actorId,
    },
  });
  await db.auditLog.create({
    data: {
      actorId: input.actorId,
      action: "admin.cms_builder_scheduled",
      entityType: "cms_page",
      entityId: page.id,
      metadata: { slug: page.slug, at: when.toISOString() },
    },
  });
  return toState(u);
}

/** Publish a due scheduled draft. Safe to call on every read: only one caller wins. */
export async function applyDueSchedule(db: PrismaClient, page: CmsPage): Promise<CmsPage> {
  if (!page.scheduledAt || page.scheduledAt.getTime() > Date.now() || !page.scheduledData) return page;
  const claimed = await db.cmsPage.updateMany({
    where: { id: page.id, scheduledAt: page.scheduledAt },
    data: { scheduledAt: null },
  });
  if (claimed.count !== 1) return (await db.cmsPage.findUnique({ where: { id: page.id } })) ?? page;
  return publishDoc(db, page, normalizeDoc(page.scheduledData), page.scheduledById, "Scheduled publish");
}

/** Builder doc that visitors see (null when never published). */
export async function getPublishedBuilderDoc(
  db: PrismaClient,
  slug: string,
): Promise<{ page: CmsPage; doc: PageDoc } | null> {
  let page = await db.cmsPage.findUnique({ where: { slug } });
  if (!page) return null;
  page = await applyDueSchedule(db, page);
  const doc = publishedDocOf(page);
  return doc ? { page, doc: await resolveSharedSections(db, doc) } : null;
}

export async function listPageRevisions(db: PrismaClient, slug: string) {
  const page = await loadPage(db, slug);
  const rows = await db.cmsPageRevision.findMany({
    where: { pageId: page.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, kind: true, note: true, createdAt: true, createdById: true, data: true },
  });
  const userIds = [...new Set(rows.map((r) => r.createdById).filter((x): x is string => !!x))];
  const users = userIds.length
    ? await db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } })
    : [];
  const names = new Map(users.map((u) => [u.id, u.name]));
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    note: r.note,
    createdAt: r.createdAt,
    by: r.createdById ? (names.get(r.createdById) ?? "Admin") : "System",
    sections: normalizeDoc(r.data).sections.length,
  }));
}

export async function saveManualRevision(
  db: PrismaClient,
  input: { slug: string; actorId: string; note?: string | null },
) {
  const page = await loadPage(db, input.slug);
  await snapshot(db, page.id, "manual", draftDocOf(page), input.actorId, input.note);
  return listPageRevisions(db, input.slug);
}

/** Copy a revision into the draft (does not publish). */
export async function restorePageRevision(
  db: PrismaClient,
  input: { slug: string; revisionId: string; actorId: string },
): Promise<BuilderPageState> {
  const page = await loadPage(db, input.slug);
  const rev = await db.cmsPageRevision.findFirst({ where: { id: input.revisionId, pageId: page.id } });
  if (!rev) throw new AuthorizationError("NOT_FOUND", "Version not found.", 404);
  // Keep the current draft recoverable before replacing it.
  await snapshot(db, page.id, "restore", draftDocOf(page), input.actorId, "Before restoring an older version");
  return saveBuilderDraft(db, { slug: input.slug, doc: rev.data, actorId: input.actorId });
}

/** Create a page from a starter template. */
export async function createBuilderPage(
  db: PrismaClient,
  input: { slug: string; title: string; category: "general" | "landing"; templateId: string; actorId: string },
): Promise<BuilderPageState> {
  const slug = input.slug.trim().toLowerCase();
  if (!SLUG_RE.test(slug) || slug === "frontpage" || slug === "city-speciality-template") {
    throw new AuthorizationError("VALIDATION_ERROR", "Use lowercase letters, numbers and dashes for the address.", 400);
  }
  if (await db.cmsPage.findUnique({ where: { slug } })) {
    throw new AuthorizationError("CMS_PAGE_EXISTS", "A page with this address already exists.", 409);
  }
  const tpl = STARTER_TEMPLATES.find((t) => t.id === input.templateId) ?? STARTER_TEMPLATES.find((t) => t.id === "blank")!;
  const doc = tpl.build();
  const hero = doc.sections.find((s) => s.type === "hero");
  if (hero && !Object.keys(asObj(hero.props.headline)).length) hero.props.headline = { en: input.title };
  const page = await db.cmsPage.create({
    data: {
      slug,
      title: input.title.trim().slice(0, 120) || slug,
      category: input.category,
      status: "DRAFT",
      draftData: { builder: doc } as unknown as Prisma.InputJsonValue,
      bodyHtml: "",
      seoTitle: input.title.trim().slice(0, 70) || slug,
      seoDescription: tpl.description.slice(0, 170),
      updatedById: input.actorId,
    },
  });
  await db.auditLog.create({
    data: {
      actorId: input.actorId,
      action: "admin.cms_page_created",
      entityType: "cms_page",
      entityId: page.id,
      metadata: { slug, template: tpl.id },
    },
  });
  return toState(page);
}

export async function deleteBuilderPage(db: PrismaClient, input: { slug: string; actorId: string }) {
  if (input.slug === "frontpage" || input.slug === "city-speciality-template") {
    throw new AuthorizationError("VALIDATION_ERROR", "This page cannot be deleted.", 400);
  }
  const page = await loadPage(db, input.slug);
  await db.cmsPage.delete({ where: { id: page.id } });
  await db.seoPage.deleteMany({ where: { path: `/pages/${page.slug}` } });
  await db.auditLog.create({
    data: { actorId: input.actorId, action: "admin.cms_page_deleted", entityType: "cms_page", entityId: page.id, metadata: { slug: page.slug } },
  });
}

// ── Data pickers ────────────────────────────────────────────────────────

export type BuilderDataOption = { value: string; label: string; hint?: string | null };

/** Options for "data" fields (specialities, cities, doctors, clinics). */
export async function listBuilderDataOptions(
  db: PrismaClient,
  source: string,
  q: string,
  values: string[] = [],
): Promise<BuilderDataOption[]> {
  const term = q.trim().slice(0, 60);
  const has = term.length > 0;
  const take = 20;
  switch (source) {
    case "speciality": {
      const rows = await db.speciality.findMany({
        where: {
          OR: [
            ...(has ? [{ name: { contains: term, mode: "insensitive" as const } }] : [{}]),
            ...(values.length ? [{ slug: { in: values } }] : []),
          ],
        },
        orderBy: { name: "asc" },
        take: has ? take : 200,
        select: { slug: true, name: true },
      });
      return rows.map((r) => ({ value: r.slug, label: r.name }));
    }
    case "city": {
      const rows = await db.doctorPracticeLocation.groupBy({
        by: ["city"],
        where: has ? { city: { contains: term, mode: "insensitive" } } : {},
        _count: { _all: true },
        orderBy: { _count: { city: "desc" } },
        take: 40,
      });
      return rows.map((r) => ({ value: r.city, label: r.city, hint: `${r._count._all} listings` }));
    }
    case "doctor": {
      const rows = await db.doctorProfile.findMany({
        where: {
          verificationStatus: "APPROVED",
          isDemo: false,
          OR: [
            ...(has
              ? [
                  { displayName: { contains: term, mode: "insensitive" as const } },
                  { slug: { contains: term.toLowerCase() } },
                ]
              : [{}]),
            ...(values.length ? [{ slug: { in: values } }] : []),
          ],
        },
        orderBy: [{ reviewCount: "desc" }, { displayName: "asc" }],
        take,
        select: {
          slug: true,
          displayName: true,
          specialities: { take: 1, select: { speciality: { select: { name: true } } } },
        },
      });
      return rows.map((r) => ({
        value: r.slug,
        label: r.displayName ?? r.slug,
        hint: r.specialities[0]?.speciality.name ?? null,
      }));
    }
    case "clinic": {
      const rows = await db.clinic.findMany({
        where: {
          verificationStatus: "APPROVED",
          isDemo: false,
          OR: [
            ...(has ? [{ name: { contains: term, mode: "insensitive" as const } }] : [{}]),
            ...(values.length ? [{ slug: { in: values } }] : []),
          ],
        },
        orderBy: { name: "asc" },
        take,
        select: { slug: true, name: true, branches: { take: 1, select: { city: true } } },
      });
      return rows.map((r) => ({ value: r.slug, label: r.name, hint: r.branches[0]?.city ?? null }));
    }
    default:
      return [];
  }
}

export { createPreviewToken, verifyPreviewToken } from "./preview-token";
