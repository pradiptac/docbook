import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getTourismConfig, listTestGuideForSitemap,
  cmsPagePublicPath,
  getDirectory,
  listPublicArticleSlugs,
  listPublicLabTestSlugs,
  listPublicQuestionSlugs,
} from "@docbook/business-logic";

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = siteUrl();
  const tourism = await getTourismConfig(prisma).catch(() => ({ enabled: false }));

  // Plan K1: upcoming published health camps, talks and classes.
  const events = await prisma.healthEvent
    .findMany({
      where: { status: "published", startsAt: { gt: new Date() } },
      select: { slug: true, citySlug: true, updatedAt: true },
      take: 2000,
    })
    .catch(() => []);
  const testGuide = await listTestGuideForSitemap(prisma).catch(() => []);
  const [doctors, clinics, cmsPages, seoPages, directory, questions, articles, labs] = await Promise.all([
    prisma.doctorProfile.findMany({
      where: { verificationStatus: "APPROVED", isDemo: false },
      select: { slug: true, updatedAt: true },
      take: 5000,
    }),
    prisma.clinic.findMany({
      where: { verificationStatus: "APPROVED", isDemo: false },
      select: { slug: true, updatedAt: true },
      take: 5000,
    }),
    prisma.cmsPage.findMany({
      where: { status: "PUBLISHED", category: { not: "template" } },
      select: {
        slug: true,
        category: true,
        updatedAt: true,
        publishedAt: true,
        publishedData: true,
      },
      take: 2000,
    }),
    prisma.seoPage.findMany({
      where: { noIndex: false },
      select: { path: true, updatedAt: true },
      take: 2000,
    }),
    getDirectory(prisma).catch(() => ({ cities: [], specialities: [] })),
    listPublicQuestionSlugs(prisma).catch(() => []),
    listPublicArticleSlugs(prisma).catch(() => []),
    listPublicLabTestSlugs(prisma).catch(() => ({ enabled: false, tests: [] })),
  ]);

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/search`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/for-doctors`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/for-clinics`, changeFrequency: "monthly", priority: 0.6 },
    ...(tourism.enabled ? [{ url: `${base}/for-travel-partners`, changeFrequency: "monthly" as const, priority: 0.5 }] : []),
    { url: `${base}/find-by-problem`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/check`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/consult`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/cities`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/specialities`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/how-it-works`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/delete-account`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/questions`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/events`, changeFrequency: "daily", priority: 0.6 },
    ...[...new Set(events.map((e) => e.citySlug))].map((c) => ({
      url: `${base}/events/in/${c}`,
      changeFrequency: "daily" as const,
      priority: 0.5,
    })),
    ...events.map((e) => ({
      url: `${base}/events/${e.slug}`,
      lastModified: e.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
    { url: `${base}/health`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/health/write-for-us`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/support`, changeFrequency: "monthly", priority: 0.3 },
    // The lab test catalogue only exists while labs are switched on.
    ...(labs.enabled
      ? [
          { url: `${base}/lab-tests`, changeFrequency: "daily" as const, priority: 0.7 },
          { url: `${base}/health-checkups`, changeFrequency: "weekly" as const, priority: 0.6 },
        ]
      : []),
  ];

  // Directory hubs: each city, and each speciality page inside it.
  const directoryEntries: MetadataRoute.Sitemap = directory.cities.flatMap((c) => [
    {
      url: `${base}/india/${c.state.slug}/${c.citySlug}`,
      changeFrequency: "daily" as const,
      priority: 0.7,
    },
    ...c.specialities.map((s) => ({
      url: `${base}/doctors/${c.citySlug}/${s.slug}`,
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
  ]);

  // One page per speciality, linking on to its city pages.
  const specialityEntries: MetadataRoute.Sitemap = directory.specialities.map((s) => ({
    url: `${base}/specialities/${s.slug}`,
    changeFrequency: "daily" as const,
    priority: 0.7,
  }));

  const cmsEntries: MetadataRoute.Sitemap = cmsPages
    .filter((p) => (p.publishedData as { builder?: { seo?: { noindex?: unknown } } } | null)?.builder?.seo?.noindex !== true)
    .map((p) => {
    const path = cmsPagePublicPath(p);
    return {
      url: `${base}${path === "/" ? "" : path}`,
      lastModified: p.publishedAt ?? p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: path === "/" ? 1 : 0.6,
    };
  });

  const seoExtra: MetadataRoute.Sitemap = seoPages
    .filter((s) => s.path !== "/" && !s.path.startsWith("/pages/"))
    .map((s) => ({
      url: `${base}${s.path}`,
      lastModified: s.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    }));

  const seen = new Set<string>();
  const merged: MetadataRoute.Sitemap = [];
  for (const entry of [
    ...staticEntries,
    ...directoryEntries,
    ...specialityEntries,
    ...cmsEntries,
    ...seoExtra,
    ...doctors.map((d) => ({
      url: `${base}/doctor/${d.slug}`,
      lastModified: d.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...articles.map((a) => ({
      url: `${base}/health/${a.slug}`,
      lastModified: a.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...questions.map((q) => ({
      url: `${base}/questions/${q.slug}`,
      lastModified: q.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    { url: `${base}/test-guide`, changeFrequency: "weekly" as const, priority: 0.6 },
    ...testGuide.map((t) => ({
      url: `${base}/test-guide/${t.slug}`,
      ...(t.updatedAt ? { lastModified: t.updatedAt } : {}),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    ...labs.tests.map((t) => ({
      url: `${base}/lab-tests/${t.slug}`,
      lastModified: t.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...clinics.map((c) => ({
      url: `${base}/clinic/${c.slug}`,
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ]) {
    if (seen.has(entry.url)) continue;
    seen.add(entry.url);
    merged.push(entry);
  }

  return merged;
}
