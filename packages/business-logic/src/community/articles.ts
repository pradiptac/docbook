import type { Prisma, PrismaClient } from "@docbook/database";
import {
  articleDecisionSchema,
  articleDraftSchema,
  articleEditorSchema,
  type ArticleDraftInput,
} from "@docbook/validation";
import { sanitizeRichHtml } from "../cms/page-builder-extras";
import { notifyUser } from "../engagement/inbox";
import { doctorName, fail, parseInput, slugifyTitle } from "./config";

export const PUBLIC_ARTICLES_PAGE_SIZE = 12;
/** Words per minute for the reading-time label. */
const WPM = 200;
/** Plain-text length an article needs before it can be submitted or published. */
const MIN_BODY_CHARS = 300;

export type ArticleStatus = "DRAFT" | "SUBMITTED" | "CHANGES_REQUESTED" | "PUBLISHED" | "ARCHIVED";
export type ArticleEvent = "submit" | "withdraw" | "publish" | "request_changes" | "archive" | "unpublish";

/**
 * Article workflow. Doctors write drafts and submit them; an editor publishes
 * or sends them back with a note. Editors may also publish their own drafts.
 * Returns the next status, or null when not allowed.
 */
export function nextArticleStatus(current: ArticleStatus, event: ArticleEvent): ArticleStatus | null {
  switch (event) {
    case "submit":
      return current === "DRAFT" || current === "CHANGES_REQUESTED" ? "SUBMITTED" : null;
    case "withdraw":
      return current === "SUBMITTED" ? "DRAFT" : null;
    case "publish":
      return current === "PUBLISHED" ? null : "PUBLISHED";
    case "request_changes":
      return current === "SUBMITTED" ? "CHANGES_REQUESTED" : null;
    case "archive":
      return current === "ARCHIVED" ? null : "ARCHIVED";
    case "unpublish":
      return current === "PUBLISHED" ? "DRAFT" : null;
    default:
      return null;
  }
}

/** Authors may edit only while the article is with them. */
export function authorCanEdit(status: ArticleStatus): boolean {
  return status === "DRAFT" || status === "CHANGES_REQUESTED";
}

/** Text of sanitised HTML, for counting words and checking length. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function readingMinutes(html: string): number {
  const words = htmlToText(html).split(" ").filter(Boolean).length;
  return Math.max(1, Math.round(words / WPM));
}

/** Words used by /health and /api/v1/articles sub-routes. */
const RESERVED_ARTICLE_SLUGS = new Set(["options", "proposals", "images", "write-for-us", "new"]);

async function uniqueArticleSlug(db: PrismaClient, title: string): Promise<string> {
  const raw = slugifyTitle(title, "health-article");
  const base = RESERVED_ARTICLE_SLUGS.has(raw) ? `${raw}-article` : raw;
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? base : `${base}-${i + 1}`;
    const taken = await db.healthArticle.findUnique({ where: { slug }, select: { id: true } });
    if (!taken) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** Sanitised, validated article fields ready to store. Topics must be active problem slugs. */
async function articleData(db: PrismaClient, input: ArticleDraftInput) {
  const bodyHtml = sanitizeRichHtml(input.bodyHtml ?? "");
  if (input.specialityId) {
    const s = await db.speciality.findUnique({ where: { id: input.specialityId }, select: { isActive: true } });
    if (!s?.isActive) fail("VALIDATION_ERROR", "Choose a speciality from the list.", 400);
  }
  const topics = [...new Set(input.topics)];
  if (topics.length) {
    const found = await db.healthConcern.findMany({ where: { slug: { in: topics }, isActive: true }, select: { slug: true } });
    if (found.length !== topics.length) fail("VALIDATION_ERROR", "Choose topics from the list.", 400);
  }
  return {
    title: input.title,
    summary: input.summary,
    bodyHtml,
    coverImageUrl: input.coverImageUrl,
    coverAlt: input.coverImageUrl ? input.coverAlt : null,
    specialityId: input.specialityId,
    ageGroups: [...new Set(input.ageGroups)],
    topics,
    readingMinutes: readingMinutes(bodyHtml),
  };
}

function assertPublishable(a: { bodyHtml: string; summary: string; title: string }) {
  if (htmlToText(a.bodyHtml).length < MIN_BODY_CHARS) {
    fail("VALIDATION_ERROR", `Write at least ${MIN_BODY_CHARS} characters before sending it for review.`, 400);
  }
}

const EDITOR_LIST_SELECT = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  status: true,
  coverImageUrl: true,
  readingMinutes: true,
  submittedAt: true,
  publishedAt: true,
  updatedAt: true,
  reviewNote: true,
  speciality: { select: { name: true } },
  authorDoctor: { select: { slug: true, displayName: true, user: { select: { name: true } } } },
  reviewerDoctor: { select: { displayName: true, user: { select: { name: true } } } },
} satisfies Prisma.HealthArticleSelect;

type EditorListRow = Prisma.HealthArticleGetPayload<{ select: typeof EDITOR_LIST_SELECT }>;

function listItem(r: EditorListRow) {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    summary: r.summary,
    status: r.status,
    coverImageUrl: r.coverImageUrl,
    readingMinutes: r.readingMinutes,
    reviewNote: r.reviewNote,
    speciality: r.speciality?.name ?? null,
    author: r.authorDoctor ? doctorName(r.authorDoctor) : null,
    authorSlug: r.authorDoctor?.slug ?? null,
    reviewer: r.reviewerDoctor ? doctorName(r.reviewerDoctor) : null,
    submittedAt: r.submittedAt?.toISOString() ?? null,
    publishedAt: r.publishedAt?.toISOString() ?? null,
    updatedAt: r.updatedAt.toISOString(),
  };
}

const EDIT_SELECT = {
  ...EDITOR_LIST_SELECT,
  bodyHtml: true,
  coverAlt: true,
  specialityId: true,
  ageGroups: true,
  topics: true,
  authorDoctorId: true,
  reviewerDoctorId: true,
} satisfies Prisma.HealthArticleSelect;

function editItem(r: Prisma.HealthArticleGetPayload<{ select: typeof EDIT_SELECT }>) {
  return {
    ...listItem(r),
    bodyHtml: r.bodyHtml,
    coverAlt: r.coverAlt,
    specialityId: r.specialityId,
    ageGroups: r.ageGroups,
    topics: r.topics,
    authorDoctorId: r.authorDoctorId,
    reviewerDoctorId: r.reviewerDoctorId,
  };
}

/* ---------------- Doctor: drafts ---------------- */

async function doctorOf(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: { id: true, verificationStatus: true, isDemo: true },
  });
  if (!d) fail("DOCTOR_PROFILE_REQUIRED", "Create your doctor profile first.", 403);
  return d;
}

async function ownArticle(db: PrismaClient, doctorId: string, id: string) {
  const a = await db.healthArticle.findUnique({ where: { id }, select: { ...EDIT_SELECT } });
  if (!a || a.authorDoctorId !== doctorId) fail("NOT_FOUND", "Article not found.", 404);
  return a;
}

export async function listMyArticles(db: PrismaClient, userId: string, take = 100) {
  const d = await doctorOf(db, userId);
  const rows = await db.healthArticle.findMany({
    where: { authorDoctorId: d.id },
    orderBy: { updatedAt: "desc" },
    take,
    select: EDITOR_LIST_SELECT,
  });
  return { verified: d.verificationStatus === "APPROVED" && !d.isDemo, items: rows.map(listItem) };
}

export async function getMyArticle(db: PrismaClient, userId: string, id: string) {
  const d = await doctorOf(db, userId);
  return editItem(await ownArticle(db, d.id, id));
}

export async function createDoctorArticle(db: PrismaClient, userId: string, raw: unknown) {
  const d = await doctorOf(db, userId);
  const input = parseInput(articleDraftSchema, raw);
  const data = await articleData(db, input);
  const row = await db.healthArticle.create({
    data: { ...data, slug: await uniqueArticleSlug(db, input.title), authorDoctorId: d.id, createdById: userId },
    select: EDIT_SELECT,
  });
  return editItem(row);
}

export async function updateDoctorArticle(db: PrismaClient, userId: string, id: string, raw: unknown) {
  const d = await doctorOf(db, userId);
  const a = await ownArticle(db, d.id, id);
  if (!authorCanEdit(a.status)) fail("ARTICLE_LOCKED", "This article is with the editors and can't be changed now.", 409);
  const data = await articleData(db, parseInput(articleDraftSchema, raw));
  const row = await db.healthArticle.update({ where: { id }, data, select: EDIT_SELECT });
  return editItem(row);
}

/** Doctor sends a draft for editor review (verified doctors only). */
export async function submitDoctorArticle(db: PrismaClient, userId: string, id: string, now = new Date()) {
  const d = await doctorOf(db, userId);
  if (d.verificationStatus !== "APPROVED" || d.isDemo) {
    fail("DOCTOR_NOT_VERIFIED", "Your profile must be verified before you can send articles.", 403);
  }
  const a = await ownArticle(db, d.id, id);
  const next = nextArticleStatus(a.status, "submit");
  if (!next) fail("INVALID_TRANSITION", "This article can't be sent for review now.", 409);
  assertPublishable(a);
  const row = await db.healthArticle.update({
    where: { id },
    data: { status: next, submittedAt: now },
    select: EDIT_SELECT,
  });
  return editItem(row);
}

/** Doctor takes a submitted article back to edit it. */
export async function withdrawDoctorArticle(db: PrismaClient, userId: string, id: string) {
  const d = await doctorOf(db, userId);
  const a = await ownArticle(db, d.id, id);
  const next = nextArticleStatus(a.status, "withdraw");
  if (!next) fail("INVALID_TRANSITION", "Only articles waiting for review can be taken back.", 409);
  return editItem(await db.healthArticle.update({ where: { id }, data: { status: next }, select: EDIT_SELECT }));
}

export async function deleteDoctorArticle(db: PrismaClient, userId: string, id: string) {
  const d = await doctorOf(db, userId);
  const a = await ownArticle(db, d.id, id);
  if (!authorCanEdit(a.status)) fail("ARTICLE_LOCKED", "Only drafts can be deleted.", 409);
  await db.healthArticle.delete({ where: { id } });
  return { ok: true };
}

/* ---------------- Editor (Super Admin) ---------------- */

export async function listArticlesForEditor(
  db: PrismaClient,
  options: { status?: ArticleStatus; q?: string; limit?: number } = {},
) {
  const q = options.q?.trim();
  const where: Prisma.HealthArticleWhereInput = {
    ...(options.status ? { status: options.status } : {}),
    ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
  };
  const [rows, grouped] = await Promise.all([
    db.healthArticle.findMany({
      where,
      orderBy: options.status === "SUBMITTED" ? { submittedAt: "asc" } : { updatedAt: "desc" },
      take: Math.min(200, Math.max(1, options.limit ?? 100)),
      select: EDITOR_LIST_SELECT,
    }),
    db.healthArticle.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const counts: Record<string, number> = {};
  for (const g of grouped) counts[g.status] = g._count._all;
  return { counts, items: rows.map(listItem) };
}

export async function getArticleForEditor(db: PrismaClient, id: string) {
  const a = await db.healthArticle.findUnique({ where: { id }, select: EDIT_SELECT });
  if (!a) fail("NOT_FOUND", "Article not found.", 404);
  return editItem(a);
}

async function checkDoctorIds(db: PrismaClient, ids: Array<string | null>) {
  for (const id of ids) {
    if (!id) continue;
    const d = await db.doctorProfile.findUnique({ where: { id }, select: { verificationStatus: true } });
    if (d?.verificationStatus !== "APPROVED") fail("VALIDATION_ERROR", "Choose a verified doctor.", 400);
  }
}

export async function createEditorArticle(db: PrismaClient, adminId: string, raw: unknown) {
  const input = parseInput(articleEditorSchema, raw);
  await checkDoctorIds(db, [input.authorDoctorId, input.reviewerDoctorId]);
  const data = await articleData(db, input);
  const row = await db.healthArticle.create({
    data: {
      ...data,
      slug: await uniqueArticleSlug(db, input.title),
      createdById: adminId,
      authorDoctorId: input.authorDoctorId,
      reviewerDoctorId: input.reviewerDoctorId,
    },
    select: EDIT_SELECT,
  });
  return editItem(row);
}

/** Editors can change any article, including published ones (the page updates at once). */
export async function updateEditorArticle(db: PrismaClient, adminId: string, id: string, raw: unknown) {
  const input = parseInput(articleEditorSchema, raw);
  const existing = await db.healthArticle.findUnique({ where: { id }, select: { reviewerDoctorId: true, status: true } });
  if (!existing) fail("NOT_FOUND", "Article not found.", 404);
  await checkDoctorIds(db, [input.authorDoctorId, input.reviewerDoctorId]);
  const data = await articleData(db, input);
  const row = await db.healthArticle.update({
    where: { id },
    data: {
      ...data,
      authorDoctorId: input.authorDoctorId,
      reviewerDoctorId: input.reviewerDoctorId,
      ...(input.reviewerDoctorId && input.reviewerDoctorId !== existing.reviewerDoctorId ? { reviewedAt: new Date() } : {}),
      ...(input.reviewerDoctorId ? {} : { reviewedAt: null }),
    },
    select: EDIT_SELECT,
  });
  await db.auditLog
    .create({ data: { actorId: adminId, action: "community.article_edited", entityType: "health_article", entityId: id } })
    .catch(() => undefined);
  return editItem(row);
}

/** Publish, send back with a note, archive or unpublish. Tells the doctor author. */
export async function decideArticle(db: PrismaClient, adminId: string, id: string, raw: unknown, now = new Date()) {
  const input = parseInput(articleDecisionSchema, raw);
  const a = await db.healthArticle.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      title: true,
      summary: true,
      bodyHtml: true,
      status: true,
      publishedAt: true,
      reviewerDoctorId: true,
      authorDoctor: { select: { userId: true } },
    },
  });
  if (!a) fail("NOT_FOUND", "Article not found.", 404);
  const next = nextArticleStatus(a.status, input.action);
  if (!next) fail("INVALID_TRANSITION", `Can't ${input.action.replace("_", " ")} an article that is ${a.status.toLowerCase()}.`, 409);
  if (input.action === "request_changes" && !input.note?.trim()) {
    fail("VALIDATION_ERROR", "Tell the author what to change.", 400);
  }
  const data: Prisma.HealthArticleUncheckedUpdateInput = { status: next };
  if (input.action === "publish") {
    assertPublishable(a);
    data.publishedAt = a.publishedAt ?? now;
    data.reviewNote = null;
    if (input.reviewerDoctorId) {
      await checkDoctorIds(db, [input.reviewerDoctorId]);
      data.reviewerDoctorId = input.reviewerDoctorId;
      data.reviewedAt = now;
    } else if (a.reviewerDoctorId) {
      data.reviewedAt = now;
    }
  }
  if (input.action === "request_changes") data.reviewNote = input.note!.trim();
  const row = await db.healthArticle.update({ where: { id }, data, select: EDIT_SELECT });
  await db.auditLog
    .create({
      data: {
        actorId: adminId,
        action: `community.article_${input.action}`,
        entityType: "health_article",
        entityId: id,
        metadata: { from: a.status, to: next },
      },
    })
    .catch(() => undefined);
  if (a.authorDoctor && (input.action === "publish" || input.action === "request_changes")) {
    await notifyUser(
      db,
      {
        userId: a.authorDoctor.userId,
        kind: "article",
        title: input.action === "publish" ? "Your article is live" : "Your article needs a few changes",
        body: input.action === "publish" ? a.title : input.note!.trim(),
        href: input.action === "publish" ? `/health/${a.slug}` : `/doctor/articles/${a.id}`,
      },
      { now, push: input.action === "publish" },
    );
  }
  return editItem(row);
}

/* ---------------- Public ---------------- */

const PUBLIC_DOCTOR_SELECT = {
  slug: true,
  displayName: true,
  photoObjectKey: true,
  yearsExperience: true,
  user: { select: { name: true } },
  specialities: { select: { speciality: { select: { name: true } } }, take: 2 },
} satisfies Prisma.DoctorProfileSelect;

function publicDoctor(d: Prisma.DoctorProfileGetPayload<{ select: typeof PUBLIC_DOCTOR_SELECT }> | null) {
  if (!d) return null;
  return {
    name: doctorName(d),
    slug: d.slug,
    photoUrl: d.photoObjectKey ? `/api/v1/doctors/${encodeURIComponent(d.slug)}/photo` : null,
    yearsExperience: d.yearsExperience,
    specialities: d.specialities.map((s) => s.speciality.name),
  };
}

export type PublicArticleCard = {
  slug: string;
  title: string;
  summary: string;
  coverImageUrl: string | null;
  coverAlt: string | null;
  readingMinutes: number;
  publishedAt: string | null;
  speciality: { name: string; slug: string } | null;
  author: string | null;
  reviewed: boolean;
};

const CARD_SELECT = {
  slug: true,
  title: true,
  summary: true,
  coverImageUrl: true,
  coverAlt: true,
  readingMinutes: true,
  publishedAt: true,
  reviewerDoctorId: true,
  speciality: { select: { name: true, slug: true } },
  authorDoctor: { select: { displayName: true, user: { select: { name: true } } } },
} satisfies Prisma.HealthArticleSelect;

function card(r: Prisma.HealthArticleGetPayload<{ select: typeof CARD_SELECT }>): PublicArticleCard {
  return {
    slug: r.slug,
    title: r.title,
    summary: r.summary,
    coverImageUrl: r.coverImageUrl,
    coverAlt: r.coverAlt,
    readingMinutes: r.readingMinutes,
    publishedAt: r.publishedAt?.toISOString() ?? null,
    speciality: r.speciality,
    author: r.authorDoctor ? doctorName(r.authorDoctor) : null,
    reviewed: Boolean(r.reviewerDoctorId),
  };
}

export async function listPublicArticles(
  db: PrismaClient,
  options: { speciality?: string; age?: string; topic?: string; q?: string; page?: number } = {},
) {
  const page = Math.max(1, options.page ?? 1);
  const q = options.q?.trim();
  const where: Prisma.HealthArticleWhereInput = {
    status: "PUBLISHED",
    ...(options.speciality ? { speciality: { slug: options.speciality } } : {}),
    ...(options.age ? { ageGroups: { has: options.age } } : {}),
    ...(options.topic ? { topics: { has: options.topic } } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { summary: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [rows, total, facets] = await Promise.all([
    db.healthArticle.findMany({
      where,
      orderBy: { publishedAt: "desc" },
      skip: (page - 1) * PUBLIC_ARTICLES_PAGE_SIZE,
      take: PUBLIC_ARTICLES_PAGE_SIZE,
      select: CARD_SELECT,
    }),
    db.healthArticle.count({ where }),
    db.healthArticle.findMany({
      where: { status: "PUBLISHED" },
      select: { topics: true, speciality: { select: { name: true, slug: true } } },
      take: 2000,
    }),
  ]);
  const specs = new Map<string, { name: string; slug: string; count: number }>();
  const topicCounts = new Map<string, number>();
  for (const f of facets) {
    if (f.speciality) {
      const s = specs.get(f.speciality.slug) ?? { ...f.speciality, count: 0 };
      s.count += 1;
      specs.set(s.slug, s);
    }
    for (const t of f.topics) topicCounts.set(t, (topicCounts.get(t) ?? 0) + 1);
  }
  const topicRows = topicCounts.size
    ? await db.healthConcern.findMany({ where: { slug: { in: [...topicCounts.keys()] } }, select: { slug: true, name: true } })
    : [];
  return {
    items: rows.map(card),
    total,
    page,
    pageSize: PUBLIC_ARTICLES_PAGE_SIZE,
    specialities: [...specs.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    topics: topicRows
      .map((t) => ({ slug: t.slug, name: t.name, count: topicCounts.get(t.slug) ?? 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}

export async function getPublicArticle(db: PrismaClient, slug: string) {
  const a = await db.healthArticle.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      id: true,
      slug: true,
      title: true,
      summary: true,
      bodyHtml: true,
      coverImageUrl: true,
      coverAlt: true,
      readingMinutes: true,
      ageGroups: true,
      topics: true,
      publishedAt: true,
      reviewedAt: true,
      updatedAt: true,
      specialityId: true,
      speciality: { select: { name: true, slug: true } },
      authorDoctor: { select: PUBLIC_DOCTOR_SELECT },
      reviewerDoctor: { select: PUBLIC_DOCTOR_SELECT },
    },
  });
  if (!a) return null;
  const [topics, related] = await Promise.all([
    a.topics.length
      ? db.healthConcern.findMany({ where: { slug: { in: a.topics } }, select: { slug: true, name: true } })
      : Promise.resolve([] as Array<{ slug: string; name: string }>),
    db.healthArticle.findMany({
      where: {
        status: "PUBLISHED",
        NOT: { id: a.id },
        ...(a.specialityId ? { OR: [{ specialityId: a.specialityId }, { topics: { hasSome: a.topics } }] } : {}),
      },
      orderBy: { publishedAt: "desc" },
      take: 3,
      select: CARD_SELECT,
    }),
  ]);
  return {
    slug: a.slug,
    title: a.title,
    summary: a.summary,
    bodyHtml: a.bodyHtml,
    coverImageUrl: a.coverImageUrl,
    coverAlt: a.coverAlt,
    readingMinutes: a.readingMinutes,
    ageGroups: a.ageGroups,
    topics,
    publishedAt: a.publishedAt?.toISOString() ?? null,
    reviewedAt: a.reviewedAt?.toISOString() ?? null,
    updatedAt: a.updatedAt.toISOString(),
    speciality: a.speciality,
    author: publicDoctor(a.authorDoctor),
    reviewer: publicDoctor(a.reviewerDoctor),
    related: related.map(card),
  };
}

export async function listPublicArticleSlugs(db: PrismaClient, take = 5000) {
  return db.healthArticle.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    take,
    select: { slug: true, updatedAt: true },
  });
}

/** Dropdown data for article forms: specialities, problems (topics) and, for editors, verified doctors. */
export async function listArticleFormOptions(db: PrismaClient, options: { doctors?: boolean } = {}) {
  const [specialities, concerns, doctors] = await Promise.all([
    db.speciality.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    db.healthConcern.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true },
    }),
    options.doctors
      ? db.doctorProfile.findMany({
          where: { verificationStatus: "APPROVED", isDemo: false },
          orderBy: { displayName: "asc" },
          take: 500,
          select: { id: true, displayName: true, user: { select: { name: true } } },
        })
      : Promise.resolve([] as Array<{ id: string; displayName: string | null; user: { name: string } }>),
  ]);
  return {
    specialities,
    concerns,
    doctors: doctors.map((d) => ({ id: d.id, name: doctorName(d) })),
  };
}
