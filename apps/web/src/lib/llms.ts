import { prisma } from "@docbook/database";
import { PUBLIC_QUESTION_WHERE, buildLlmsTxt, getDirectory } from "@docbook/business-logic";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { loadSeoConfig } from "@/lib/seo-config";
import { siteUrl } from "@/lib/structured-data";

/** Builds /llms.txt or /llms-full.txt; null when switched off in settings. */
export async function renderLlms(full: boolean): Promise<string | null> {
  const [seo, branding] = await Promise.all([loadSeoConfig(), loadPlatformBranding()]);
  if (!seo.llmsEnabled || seo.noindexSite) return null;
  const take = full ? 2000 : 15;
  const [directory, articles, questions] = await Promise.all([
    getDirectory(prisma).catch(() => ({ cities: [], specialities: [] })),
    prisma.healthArticle
      .findMany({ where: { status: "PUBLISHED" }, orderBy: { publishedAt: "desc" }, take, select: { slug: true, title: true, summary: true } })
      .catch(() => []),
    prisma.healthQuestion
      .findMany({ where: PUBLIC_QUESTION_WHERE, orderBy: { answeredAt: "desc" }, take, select: { slug: true, title: true } })
      .catch(() => []),
  ]);
  return buildLlmsTxt({
    name: branding.platformName || "Docbook",
    baseUrl: siteUrl(),
    summary: seo.llmsSummary,
    tagline: branding.tagline,
    faq: seo.homeFaq,
    specialities: directory.specialities.map((s) => ({ name: s.name, slug: s.slug })),
    cities: directory.cities.map((c) => ({ name: c.city, path: `/india/${c.state.slug}/${c.citySlug}` })),
    articles: articles.map((a) => ({ title: a.title, slug: a.slug, excerpt: a.summary })),
    questions,
    contact: { email: seo.org.email ?? branding.supportEmail, phone: seo.org.phone ?? branding.supportPhone },
    full,
  });
}

export function llmsResponse(body: string | null) {
  if (body === null) return new Response("Not found", { status: 404 });
  return new Response(body, {
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
