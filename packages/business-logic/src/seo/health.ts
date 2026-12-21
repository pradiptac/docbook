import type { PrismaClient } from "@docbook/database";
import type { SeoConfig } from "./config";

export type SeoCheck = {
  id: string;
  /** "seo" (search engines), "aeo" (answer boxes, voice), "geo" (AI assistants). */
  area: "seo" | "aeo" | "geo";
  ok: boolean;
  title: string;
  detail: string;
  /** Where to fix it. */
  href?: string;
  count?: number;
};

/**
 * A plain checklist for Admin → Settings → SEO, AEO and GEO: what is set,
 * what is missing, and which public pages are thin. Read-only.
 */
export async function getSeoHealth(db: PrismaClient, config: SeoConfig, opts: { tagline: string | null; ogImageUrl: string | null }): Promise<SeoCheck[]> {
  const live = { verificationStatus: "APPROVED" as const, isDemo: false };
  const [doctors, doctorsNoBio, doctorsNoPhoto, clinics, clinicsNoAbout, articles, articlesNoCover, articlesNoAlt, answered, overrides, shortOverrides] =
    await Promise.all([
      db.doctorProfile.count({ where: live }),
      db.doctorProfile.count({ where: { ...live, OR: [{ bio: null }, { bio: "" }] } }),
      db.doctorProfile.count({ where: { ...live, photoObjectKey: null } }),
      db.clinic.count({ where: live }),
      db.clinic.count({ where: { ...live, OR: [{ description: null }, { description: "" }] } }),
      db.healthArticle.count({ where: { status: "PUBLISHED" } }),
      db.healthArticle.count({ where: { status: "PUBLISHED", coverImageUrl: null } }),
      db.healthArticle.count({ where: { status: "PUBLISHED", coverImageUrl: { not: null }, OR: [{ coverAlt: null }, { coverAlt: "" }] } }),
      db.healthQuestion.count({ where: { status: "ANSWERED" } }),
      db.seoPage.count(),
      db.seoPage.findMany({ select: { path: true, description: true } }).then((rows) => rows.filter((r) => r.description.length < 50 || r.description.length > 170).length),
    ]);

  const s = "/admin/settings?section=seo";
  const checks: SeoCheck[] = [
    {
      id: "indexing",
      area: "seo",
      ok: !config.noindexSite,
      title: config.noindexSite ? "The whole site is hidden from search engines" : "Search engines may index the site",
      detail: config.noindexSite ? "Turn off \"Hide the whole site\" before launch, or nobody will find it on Google." : "Private pages (admin, portals, patient pages, payments) stay blocked in robots.txt.",
      href: s,
    },
    {
      id: "description",
      area: "seo",
      ok: Boolean(config.defaultDescription || opts.tagline),
      title: "Default description",
      detail: "Shown under the site name in search results when a page has no description of its own.",
      href: s,
    },
    {
      id: "og-image",
      area: "seo",
      ok: Boolean(opts.ogImageUrl),
      title: "Share image",
      detail: "The picture shown when a link is shared on WhatsApp, Facebook or X. Set it in Settings → General & Branding.",
      href: "/admin/settings?section=general",
    },
    {
      id: "verification",
      area: "seo",
      ok: Boolean(config.verification.google || config.verification.bing),
      title: "Google Search Console and Bing Webmaster verification",
      detail: "Verify the site to see search queries, submit the sitemap and get indexing alerts.",
      href: s,
    },
    {
      id: "indexnow",
      area: "seo",
      ok: Boolean(config.indexNowKey),
      title: "IndexNow",
      detail: "Tells Bing, Yandex and other engines about new and changed pages within minutes.",
      href: s,
    },
    {
      id: "entity",
      area: "geo",
      ok: Boolean(config.org.legalName && config.org.sameAs.length && (config.org.email || config.org.phone)),
      title: "Organisation details",
      detail: "Legal name, official profiles (LinkedIn, X, Facebook, Wikipedia) and contact let search and AI engines recognise the brand as one entity.",
      href: s,
    },
    {
      id: "ai-crawlers",
      area: "geo",
      ok: config.aiCrawlers !== "block",
      title: config.aiCrawlers === "block" ? "AI assistants are blocked" : config.aiCrawlers === "search_only" ? "AI assistants may cite pages; training bots are blocked" : "AI assistants may read and cite public pages",
      detail: "ChatGPT, Claude, Perplexity and Google AI answers can only recommend pages their bots are allowed to read.",
      href: s,
    },
    {
      id: "llms",
      area: "geo",
      ok: config.llmsEnabled,
      title: "llms.txt",
      detail: "A plain map of the site for AI assistants at /llms.txt, built from specialities, cities, articles and answered questions.",
      href: "/llms.txt",
    },
    {
      id: "faq",
      area: "aeo",
      ok: config.homeFaq.length >= 3,
      title: `Home page FAQ (${config.homeFaq.length} questions)`,
      detail: "Short questions and answers marked up as FAQPage, used for answer boxes, voice search and AI answers. Aim for 5 to 10.",
      href: s,
      count: config.homeFaq.length,
    },
    {
      id: "speakable",
      area: "aeo",
      ok: config.speakable,
      title: "Speakable summaries",
      detail: "Marks the summary of each health article and answer, so voice assistants can read it aloud.",
      href: s,
    },
    {
      id: "doctor-bios",
      area: "seo",
      ok: doctors === 0 || doctorsNoBio / doctors <= 0.2,
      title: `${doctorsNoBio} of ${doctors} doctor profiles have no bio`,
      detail: "Profiles with a few lines about experience and treatments rank better and are quoted by AI answers.",
      href: "/admin/doctors",
      count: doctorsNoBio,
    },
    {
      id: "doctor-photos",
      area: "seo",
      ok: doctors === 0 || doctorsNoPhoto / doctors <= 0.2,
      title: `${doctorsNoPhoto} of ${doctors} doctor profiles have no photo`,
      detail: "A photo improves clicks from search results and image search.",
      href: "/admin/doctors",
      count: doctorsNoPhoto,
    },
    {
      id: "clinic-about",
      area: "seo",
      ok: clinics === 0 || clinicsNoAbout / clinics <= 0.2,
      title: `${clinicsNoAbout} of ${clinics} clinics have no description`,
      detail: "A short description with services and the area helps local search.",
      href: "/admin/clinics",
      count: clinicsNoAbout,
    },
    {
      id: "articles",
      area: "aeo",
      ok: articles >= 10,
      title: `${articles} published health articles`,
      detail: "Doctor-written articles answer the questions people type and ask AI assistants. Aim for at least 10, then one a week.",
      href: "/admin/articles",
      count: articles,
    },
    {
      id: "article-images",
      area: "seo",
      ok: articlesNoCover + articlesNoAlt === 0,
      title: `${articlesNoCover} articles without a cover, ${articlesNoAlt} covers without alt text`,
      detail: "Covers appear in Google Discover and image search; alt text describes them to screen readers and search engines.",
      href: "/admin/articles",
    },
    {
      id: "answers",
      area: "aeo",
      ok: answered >= 10,
      title: `${answered} questions answered by doctors`,
      detail: "Each answered question is a QAPage: a strong match for \"People also ask\" and AI answers.",
      href: "/admin/questions",
      count: answered,
    },
    {
      id: "overrides",
      area: "seo",
      ok: shortOverrides === 0,
      title: `${overrides} page overrides, ${shortOverrides} with a description that is too short or long`,
      detail: "Keep each description between 50 and 170 characters.",
      href: "/admin/settings?section=templates&tab=seo",
    },
  ];
  return checks;
}

/** Sends changed URLs to IndexNow (Bing, Yandex, Seznam, Naver…). */
export async function submitIndexNow(input: { host: string; key: string; keyLocation: string; urls: string[] }, fetchImpl: typeof fetch = fetch) {
  const urls = [...new Set(input.urls)].slice(0, 10000);
  if (!urls.length) return { ok: true, status: 200, submitted: 0 };
  const res = await fetchImpl("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: input.host, key: input.key, keyLocation: input.keyLocation, urlList: urls }),
    signal: AbortSignal.timeout(15000),
  });
  return { ok: res.status === 200 || res.status === 202, status: res.status, submitted: urls.length };
}
