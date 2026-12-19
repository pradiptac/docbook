import { Prisma, type PrismaClient } from "@docbook/database";
import { normalizeDoc } from "./page-builder";

/**
 * Per-section analytics for page-builder pages: daily view and click
 * counters per section and A/B variant. Counts only, no visitor data.
 */

export const PAGE_STAT_ID = "__page";
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const MAX_EVENTS = 60;

export type CmsEventInput = { sectionId: string; kind: "view" | "click" };

/** Section ids a published page can report on (both variants). */
const pageIdsCache = new Map<string, { at: number; ids: Set<string> | null }>();

async function liveSectionIds(db: PrismaClient, slug: string): Promise<Set<string> | null> {
  const hit = pageIdsCache.get(slug);
  if (hit && Date.now() - hit.at < 60_000) return hit.ids;
  const page = await db.cmsPage.findUnique({ where: { slug }, select: { publishedData: true } });
  const raw = (page?.publishedData as { builder?: unknown } | null)?.builder;
  let ids: Set<string> | null = null;
  if (raw) {
    const doc = normalizeDoc(raw);
    ids = new Set([PAGE_STAT_ID, ...doc.sections.map((s) => s.id), ...(doc.experiment?.variantB ?? []).map((s) => s.id)]);
  }
  if (pageIdsCache.size > 500) pageIdsCache.clear();
  pageIdsCache.set(slug, { at: Date.now(), ids });
  return ids;
}

/** Aggregate a batch of events from one page view into the daily counters. */
export function aggregateCmsEvents(events: unknown, allowed: Set<string>) {
  const counts = new Map<string, { views: number; clicks: number }>();
  if (!Array.isArray(events)) return counts;
  for (const e of events.slice(0, MAX_EVENTS)) {
    if (!e || typeof e !== "object") continue;
    const { sectionId, kind } = e as Record<string, unknown>;
    if (typeof sectionId !== "string" || !ID_RE.test(sectionId) || !allowed.has(sectionId)) continue;
    if (kind !== "view" && kind !== "click") continue;
    const c = counts.get(sectionId) ?? { views: 0, clicks: 0 };
    // One view per section per batch; clicks are capped so one visitor can't skew a section.
    if (kind === "view") c.views = 1;
    else c.clicks = Math.min(c.clicks + 1, 5);
    counts.set(sectionId, c);
  }
  return counts;
}

export async function recordCmsEvents(
  db: PrismaClient,
  input: { slug: string; variant: unknown; events: unknown },
): Promise<number> {
  if (typeof input.slug !== "string" || !/^[a-z0-9-]{1,80}$/.test(input.slug)) return 0;
  const allowed = await liveSectionIds(db, input.slug);
  if (!allowed) return 0;
  const variant = input.variant === "b" ? "b" : "a";
  const counts = aggregateCmsEvents(input.events, allowed);
  if (!counts.size) return 0;
  const day = new Date(new Date().toISOString().slice(0, 10));
  const rows = [...counts].map(
    ([sectionId, c]) =>
      Prisma.sql`(${`st_${crypto.randomUUID()}`}, ${input.slug}, ${sectionId}, ${variant}, ${day}::date, ${c.views}, ${c.clicks})`,
  );
  await db.$executeRaw`
    INSERT INTO cms_section_stat (id, "pageSlug", "sectionId", variant, day, views, clicks)
    VALUES ${Prisma.join(rows)}
    ON CONFLICT ("pageSlug", "sectionId", variant, day)
    DO UPDATE SET views = cms_section_stat.views + EXCLUDED.views, clicks = cms_section_stat.clicks + EXCLUDED.clicks`;
  return counts.size;
}

export type CmsInsights = {
  days: number;
  variants: Array<{ variant: "a" | "b"; pageViews: number; clicks: number; leads: number }>;
  sections: Array<{ sectionId: string; variant: "a" | "b"; views: number; clicks: number }>;
  daily: Array<{ day: string; a: number; b: number }>;
};

/** Totals for the builder's Insights panel. */
export async function getCmsInsights(db: PrismaClient, slug: string, days = 30): Promise<CmsInsights> {
  const span = Math.min(Math.max(Math.round(days), 1), 365);
  const since = new Date(new Date().toISOString().slice(0, 10));
  since.setUTCDate(since.getUTCDate() - (span - 1));
  const [rows, leads] = await Promise.all([
    db.cmsSectionStat.groupBy({
      by: ["sectionId", "variant"],
      where: { pageSlug: slug, day: { gte: since } },
      _sum: { views: true, clicks: true },
    }),
    db.cmsLead.groupBy({ by: ["variant"], where: { pageSlug: slug, createdAt: { gte: since } }, _count: { _all: true } }),
  ]);
  const daily = await db.cmsSectionStat.findMany({
    where: { pageSlug: slug, sectionId: PAGE_STAT_ID, day: { gte: since } },
    select: { day: true, variant: true, views: true },
    orderBy: { day: "asc" },
  });
  const byDay = new Map<string, { a: number; b: number }>();
  for (let i = 0; i < span; i++) {
    const d = new Date(since);
    d.setUTCDate(d.getUTCDate() + i);
    byDay.set(d.toISOString().slice(0, 10), { a: 0, b: 0 });
  }
  for (const r of daily) {
    const k = r.day.toISOString().slice(0, 10);
    const v = byDay.get(k);
    if (v) v[r.variant === "b" ? "b" : "a"] += r.views;
  }
  const variants = (["a", "b"] as const).map((variant) => {
    const mine = rows.filter((r) => r.variant === variant);
    return {
      variant,
      pageViews: mine.find((r) => r.sectionId === PAGE_STAT_ID)?._sum.views ?? 0,
      clicks: mine.filter((r) => r.sectionId !== PAGE_STAT_ID).reduce((a, r) => a + (r._sum.clicks ?? 0), 0),
      leads: leads.find((l) => l.variant === variant)?._count._all ?? 0,
    };
  });
  return {
    days: span,
    variants,
    sections: rows
      .filter((r) => r.sectionId !== PAGE_STAT_ID)
      .map((r) => ({
        sectionId: r.sectionId,
        variant: r.variant === "b" ? ("b" as const) : ("a" as const),
        views: r._sum.views ?? 0,
        clicks: r._sum.clicks ?? 0,
      })),
    daily: [...byDay].map(([day, v]) => ({ day, ...v })),
  };
}

/** Which variant a visitor sees: a stored choice, else a fresh draw by the split. */
export function pickVariant(stored: string | undefined, split: number, rand = Math.random()): "a" | "b" {
  if (stored === "a" || stored === "b") return stored;
  return rand * 100 < split ? "b" : "a";
}
