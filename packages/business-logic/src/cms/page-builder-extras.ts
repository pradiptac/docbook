import { createHash } from "node:crypto";
import sanitizeHtml from "sanitize-html";
import { Prisma, type PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getObjectStore } from "../storage/object-store";
import {
  getSectionDef,
  normalizeDoc,
  normalizeSection,
  type FieldDef,
  type PageDoc,
  type Section,
} from "./page-builder";
import { cityTemplateDoc, clinicProfileTemplateDoc, doctorProfileTemplateDoc } from "./page-builder/templates";

// ── Rich text sanitising ────────────────────────────────────────────────

const RICH_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li",
    "blockquote", "figure", "figcaption", "img", "hr", "table", "thead", "tbody", "tr", "th", "td",
    "span", "div", "sup", "sub", "code", "pre",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    img: ["src", "alt", "width", "height", "loading", "style", "class"],
    figure: ["style", "class"],
    "*": ["class", "style"],
    td: ["colspan", "rowspan"],
    th: ["colspan", "rowspan"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: { img: ["https"] },
  allowProtocolRelative: false,
  allowedStyles: {
    "*": {
      "text-align": [/^(left|right|center|justify)$/],
      float: [/^(left|right|none)$/],
      width: [/^\d{1,3}%$/, /^\d{1,4}px$/],
      "max-width": [/^\d{1,3}%$/],
      margin: [/^[\d.\s a-z%-]{1,40}$/],
      "margin-left": [/^[\d.a-z%-]{1,12}$/],
      "margin-right": [/^[\d.a-z%-]{1,12}$/],
    },
  },
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: attribs.target === "_blank" ? { ...attribs, rel: "noopener noreferrer" } : attribs,
    }),
  },
  // Images from our own upload route have relative src; keep them.
  exclusiveFilter: (frame) =>
    frame.tag === "img" && !!frame.attribs.src && !/^(https:\/\/|\/api\/v1\/)/.test(frame.attribs.src),
};

/** Strip scripts, handlers and unknown markup from admin-authored HTML. */
export function sanitizeRichHtml(html: string): string {
  return sanitizeHtml(html, RICH_OPTIONS);
}

function sanitizeFields(fields: FieldDef[], props: Record<string, unknown>) {
  for (const f of fields) {
    const v = props[f.key];
    if (f.kind === "richtext" && v && typeof v === "object") {
      const out: Record<string, string> = {};
      for (const [loc, html] of Object.entries(v as Record<string, string>)) {
        if (typeof html === "string") out[loc] = sanitizeRichHtml(html);
      }
      props[f.key] = out;
    } else if (f.kind === "list" && Array.isArray(v)) {
      for (const item of v) if (item && typeof item === "object") sanitizeFields(f.fields, item as Record<string, unknown>);
    }
  }
}

/** Sanitise every rich-text field of a document (run on the server before saving). */
export function sanitizeDoc(doc: PageDoc): PageDoc {
  const clean = structuredClone(doc);
  const all = [...clean.sections, ...(clean.experiment?.variantB ?? [])];
  for (const s of all) {
    const def = getSectionDef(s.type);
    if (def) sanitizeFields(def.fields, s.props as Record<string, unknown>);
  }
  return clean;
}

// ── Media library ───────────────────────────────────────────────────────

const FOLDER_RE = /^[\p{L}\p{N} _-]{1,40}$/u;

export function cleanFolder(v: unknown): string {
  const f = typeof v === "string" ? v.trim() : "";
  return FOLDER_RE.test(f) ? f : "General";
}

export async function recordCmsMedia(
  db: PrismaClient,
  input: {
    objectKey: string;
    url: string;
    fileName: string;
    width: number;
    height: number;
    sizeBytes: number;
    alt?: string;
    folder?: string;
    actorId: string;
  },
) {
  return db.cmsMedia.create({
    data: {
      objectKey: input.objectKey,
      url: input.url,
      fileName: input.fileName.slice(0, 120),
      width: input.width,
      height: input.height,
      sizeBytes: input.sizeBytes,
      alt: (input.alt ?? "").slice(0, 200),
      folder: cleanFolder(input.folder),
      createdById: input.actorId,
    },
  });
}

export async function listCmsMedia(
  db: PrismaClient,
  input: { folder?: string | null; q?: string | null; take?: number; cursor?: string | null },
) {
  const take = Math.min(Math.max(input.take ?? 48, 1), 96);
  const where: Prisma.CmsMediaWhereInput = {
    ...(input.folder ? { folder: input.folder } : {}),
    ...(input.q?.trim()
      ? {
          OR: [
            { fileName: { contains: input.q.trim(), mode: "insensitive" } },
            { alt: { contains: input.q.trim(), mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [items, folders] = await Promise.all([
    db.cmsMedia.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: take + 1,
      ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
    }),
    db.cmsMedia.groupBy({ by: ["folder"], _count: { _all: true }, orderBy: { folder: "asc" } }),
  ]);
  return {
    items: items.slice(0, take),
    nextCursor: items.length > take ? items[take - 1]!.id : null,
    folders: folders.map((f) => ({ name: f.folder, count: f._count._all })),
  };
}

/** Pages whose draft or live copy mentions this image URL. */
export async function cmsMediaUsage(db: PrismaClient, url: string) {
  const like = `%${url.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const rows = await db.$queryRaw<Array<{ slug: string; title: string }>>`
    SELECT slug, title FROM cms_page
    WHERE "draftData"::text LIKE ${like} OR "publishedData"::text LIKE ${like}
       OR COALESCE("scheduledData"::text, '') LIKE ${like}
       OR COALESCE("ogImageUrl", '') = ${url}
    ORDER BY title LIMIT 50`;
  const shared = await db.$queryRaw<Array<{ name: string }>>`
    SELECT name FROM cms_shared_section WHERE data::text LIKE ${like} LIMIT 20`;
  return { pages: rows, shared: shared.map((s) => s.name) };
}

export async function updateCmsMedia(
  db: PrismaClient,
  input: { id: string; alt?: string; folder?: string },
) {
  return db.cmsMedia.update({
    where: { id: input.id },
    data: {
      ...(input.alt !== undefined ? { alt: input.alt.slice(0, 200) } : {}),
      ...(input.folder !== undefined ? { folder: cleanFolder(input.folder) } : {}),
    },
  });
}

/** Delete an unused image. Images still used on a page are refused. */
export async function deleteCmsMedia(db: PrismaClient, input: { id: string; actorId: string }) {
  const media = await db.cmsMedia.findUnique({ where: { id: input.id } });
  if (!media) throw new AuthorizationError("NOT_FOUND", "Image not found.", 404);
  const usage = await cmsMediaUsage(db, media.url);
  if (usage.pages.length || usage.shared.length) {
    const where = [...usage.pages.map((p) => p.title), ...usage.shared].slice(0, 3).join(", ");
    throw new AuthorizationError("CMS_MEDIA_IN_USE", `This image is still used on: ${where}. Remove it there first.`, 409);
  }
  await db.cmsMedia.delete({ where: { id: media.id } });
  await getObjectStore().delete(media.objectKey).catch(() => undefined);
  await db.auditLog.create({
    data: { actorId: input.actorId, action: "cms.image_deleted", entityType: "cms_image", entityId: media.objectKey, metadata: { url: media.url } },
  });
}

// ── Shared sections ─────────────────────────────────────────────────────

export async function listSharedSections(db: PrismaClient) {
  const rows = await db.cmsSharedSection.findMany({ orderBy: { updatedAt: "desc" }, take: 100 });
  return rows.flatMap((r) => {
    const s = normalizeSection({ ...(r.data as object), id: r.id, type: r.type });
    return s ? [{ id: r.id, name: r.name, type: r.type, updatedAt: r.updatedAt, section: s }] : [];
  });
}

/** Turn a section into a shared block; returns the stored id. */
export async function createSharedSection(
  db: PrismaClient,
  input: { name: string; section: unknown; actorId: string },
) {
  const s = normalizeSection(input.section);
  if (!s) throw new AuthorizationError("VALIDATION_ERROR", "Unknown section.", 400);
  const name = input.name.trim().slice(0, 80) || getSectionDef(s.type)?.name || "Shared block";
  const row = await db.cmsSharedSection.create({
    data: { name, type: s.type, data: sharedData(s), updatedById: input.actorId },
  });
  return { id: row.id, name: row.name };
}

function sharedData(s: Section): Prisma.InputJsonValue {
  return { props: s.props, design: s.design, visibility: s.visibility, hidden: s.hidden } as unknown as Prisma.InputJsonValue;
}

/** On publish: shared sections on the page overwrite their shared block. */
export async function pushSharedSections(
  db: PrismaClient | Prisma.TransactionClient,
  doc: PageDoc,
  actorId: string | null,
) {
  for (const s of doc.sections) {
    if (!s.sharedId) continue;
    await db.cmsSharedSection.updateMany({
      where: { id: s.sharedId, type: s.type },
      data: { data: sharedData(s), updatedById: actorId },
    });
  }
}

/** Swap shared sections for the latest shared content (used for live pages). */
export async function resolveSharedSections(db: PrismaClient, doc: PageDoc): Promise<PageDoc> {
  const ids = [...new Set(doc.sections.map((s) => s.sharedId).filter((x): x is string => !!x))];
  if (!ids.length) return doc;
  const rows = await db.cmsSharedSection.findMany({ where: { id: { in: ids } } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return {
    ...doc,
    sections: doc.sections.map((s) => {
      const row = s.sharedId ? byId.get(s.sharedId) : undefined;
      if (!row || row.type !== s.type) return s;
      const fresh = normalizeSection({ ...(row.data as object), id: s.id, type: s.type, sharedId: s.sharedId, anchor: s.anchor, note: s.note });
      return fresh ?? s;
    }),
  };
}

export async function deleteSharedSection(db: PrismaClient, id: string) {
  await db.cmsSharedSection.deleteMany({ where: { id } });
}

// ── Lead forms ──────────────────────────────────────────────────────────

const PHONE_RE = /^[+\d][\d\s-]{6,18}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

/** Save an enquiry from a published lead-form section. */
export async function submitCmsLead(
  db: PrismaClient,
  input: {
    pageSlug: string;
    sectionId: string;
    name: string;
    phone: string;
    email?: string | null;
    city?: string | null;
    message?: string | null;
    ip?: string | null;
  },
) {
  const page = await db.cmsPage.findUnique({ where: { slug: input.pageSlug } });
  const doc = page?.publishedData ? normalizeDoc((page.publishedData as { builder?: unknown }).builder) : null;
  const inB = doc?.experiment?.variantB.some((s) => s.id === input.sectionId) ?? false;
  const section = [...(doc?.sections ?? []), ...(doc?.experiment?.variantB ?? [])].find(
    (s) => s.id === input.sectionId && s.type === "leadForm" && !s.hidden,
  );
  if (!section) throw new AuthorizationError("NOT_FOUND", "This form is no longer available.", 404);
  const name = input.name.trim().slice(0, 80);
  const phone = input.phone.trim().slice(0, 20);
  const email = input.email?.trim().slice(0, 254) || null;
  if (name.length < 2) throw new AuthorizationError("VALIDATION_ERROR", "Please enter your name.", 400);
  if (!PHONE_RE.test(phone)) throw new AuthorizationError("VALIDATION_ERROR", "Please enter a valid phone number.", 400);
  if (email && !EMAIL_RE.test(email)) throw new AuthorizationError("VALIDATION_ERROR", "Please enter a valid email.", 400);
  const ipHash = input.ip ? createHash("sha256").update(`cms-lead:${input.ip}`).digest("hex").slice(0, 32) : null;
  if (ipHash) {
    const recent = await db.cmsLead.count({ where: { ipHash, createdAt: { gte: new Date(Date.now() - 60 * 60_000) } } });
    if (recent >= 5) throw new AuthorizationError("RATE_LIMITED", "Too many enquiries. Please try again later.", 429);
  }
  return db.cmsLead.create({
    data: {
      pageSlug: input.pageSlug,
      sectionId: input.sectionId,
      audience: typeof section.props.audience === "string" ? section.props.audience : "clinic",
      name,
      phone,
      email,
      city: input.city?.trim().slice(0, 60) || null,
      message: input.message?.trim().slice(0, 2000) || null,
      ipHash,
      variant: inB ? "b" : "a",
    },
    select: { id: true },
  });
}

export async function listCmsLeads(db: PrismaClient, input: { status?: string | null; take?: number }) {
  return db.cmsLead.findMany({
    where: input.status ? { status: input.status } : {},
    orderBy: { createdAt: "desc" },
    take: Math.min(input.take ?? 200, 500),
  });
}

export async function updateCmsLeadStatus(db: PrismaClient, input: { id: string; status: string; actorId: string }) {
  if (!["new", "contacted", "closed"].includes(input.status)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Unknown status.", 400);
  }
  const lead = await db.cmsLead.update({ where: { id: input.id }, data: { status: input.status } });
  await db.auditLog.create({
    data: { actorId: input.actorId, action: "cms.lead_status", entityType: "cms_lead", entityId: lead.id, metadata: { status: input.status } },
  });
  return lead;
}

// ── Live data for sections ──────────────────────────────────────────────

/** Recent 4★+ written reviews of approved doctors, newest first. */
export async function getTestimonialReviews(db: PrismaClient, limit = 9) {
  const rows = await db.doctorReview.findMany({
    where: {
      rating: { gte: 4 },
      hidden: false,
      flagged: false,
      comment: { not: null },
      doctor: { verificationStatus: "APPROVED", isDemo: false },
    },
    orderBy: { createdAt: "desc" },
    take: limit * 3,
    select: {
      id: true,
      rating: true,
      comment: true,
      patient: { select: { name: true } },
      doctor: { select: { displayName: true, slug: true } },
    },
  });
  return rows
    .filter((r) => (r.comment ?? "").trim().length >= 20)
    .slice(0, limit)
    .map((r) => {
      const parts = (r.patient.name ?? "").trim().split(/\s+/).filter(Boolean);
      const name = parts.length ? `${parts[0]}${parts[1] ? ` ${parts[1][0]}.` : ""}` : "Patient";
      return {
        id: r.id,
        quote: r.comment!.trim().slice(0, 400),
        name,
        rating: r.rating,
        doctorName: r.doctor.displayName ?? r.doctor.slug,
        doctorSlug: r.doctor.slug,
      };
    });
}

/** Active subscription plans for the pricing section. */
export async function getPublicPlans(db: PrismaClient, audience: "CLINIC" | "DOCTOR") {
  const plans = await db.subscriptionPlan.findMany({
    where: { audience, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { pricePaise: "asc" }],
    take: 4,
    select: {
      code: true,
      name: true,
      description: true,
      pricePaise: true,
      billingInterval: true,
      features: { where: { enabled: true }, select: { featureKey: true, limitValue: true }, orderBy: { featureKey: "asc" } },
    },
  });
  return plans;
}

/** Approved clinics with a logo, for the partner-logo section. */
export async function getClinicLogos(db: PrismaClient, limit = 18) {
  const rows = await db.clinic.findMany({
    where: { verificationStatus: "APPROVED", isDemo: false, logoObjectKey: { not: null } },
    orderBy: { name: "asc" },
    take: limit,
    select: { name: true, slug: true },
  });
  return rows.map((r) => ({ name: r.name, href: `/clinic/${r.slug}`, url: `/api/v1/clinics/${r.slug}/logo` }));
}

// ── City × speciality template ──────────────────────────────────────────

export const CITY_TEMPLATE_SLUG = "city-speciality-template";

export const DOCTOR_TEMPLATE_SLUG = "doctor-profile-template";
export const CLINIC_TEMPLATE_SLUG = "clinic-profile-template";

const TEMPLATE_PAGES = {
  [CITY_TEMPLATE_SLUG]: { title: "City and speciality pages", build: cityTemplateDoc },
  [DOCTOR_TEMPLATE_SLUG]: { title: "Doctor profile blocks", build: doctorProfileTemplateDoc },
  [CLINIC_TEMPLATE_SLUG]: { title: "Clinic profile blocks", build: clinicProfileTemplateDoc },
} as const;

export const TEMPLATE_SLUGS = Object.keys(TEMPLATE_PAGES) as Array<keyof typeof TEMPLATE_PAGES>;

export function isTemplateSlug(slug: string): slug is keyof typeof TEMPLATE_PAGES {
  return slug in TEMPLATE_PAGES;
}

/** Builder page whose sections are reused on many pages (filled with page values). */
export async function ensureTemplatePage(db: PrismaClient, slug: keyof typeof TEMPLATE_PAGES) {
  const existing = await db.cmsPage.findUnique({ where: { slug } });
  if (existing) return existing;
  const t = TEMPLATE_PAGES[slug];
  return db.cmsPage.create({
    data: {
      slug,
      title: t.title,
      category: "template",
      status: "DRAFT",
      bodyHtml: "",
      draftData: { builder: t.build() } as unknown as Prisma.InputJsonValue,
    },
  });
}

/** Builder page used for every /doctors/[city]/[speciality] page. */
export function ensureCityTemplatePage(db: PrismaClient) {
  return ensureTemplatePage(db, CITY_TEMPLATE_SLUG);
}

/** Make sure every template page exists (admin page list). */
export async function ensureTemplatePages(db: PrismaClient) {
  for (const slug of TEMPLATE_SLUGS) await ensureTemplatePage(db, slug);
}

/** Replace {city}, {speciality}, {doctor} and {clinic} in every text of a document. */
export function fillTemplateVars(doc: PageDoc, vars: Record<string, string>): PageDoc {
  const json = JSON.stringify(doc).replace(/\{(city|speciality|doctor|clinic)\}/g, (_, k: string) =>
    JSON.stringify(vars[k] ?? "").slice(1, -1),
  );
  return JSON.parse(json) as PageDoc;
}
