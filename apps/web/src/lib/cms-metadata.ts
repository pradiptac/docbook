import type { Metadata } from "next";
import type { CmsPage } from "@docbook/database";
import { resolveCmsSeoFields } from "@docbook/business-logic";

const siteUrl =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
  "http://localhost:3000";

/** Build Next.js Metadata for any CMS page (home or general). */
export function metadataFromCmsPage(
  page: Pick<
    CmsPage,
    | "slug"
    | "category"
    | "title"
    | "seoTitle"
    | "seoDescription"
    | "ogImageUrl"
    | "bodyHtml"
    | "status"
  > & { publishedData?: unknown },
  opts?: { absoluteTitle?: boolean },
): Metadata {
  const seo = resolveCmsSeoFields(page);
  const url = `${siteUrl}${seo.path === "/" ? "" : seo.path}`;
  const images = seo.ogImageUrl ? [{ url: seo.ogImageUrl }] : undefined;
  // Live as long as a published copy exists (newer draft edits don't unpublish).
  const builderSeo = (page.publishedData as { builder?: { seo?: { noindex?: unknown; canonical?: unknown } } } | null)
    ?.builder?.seo;
  const indexable = (page.status === "PUBLISHED" || page.publishedData != null) && builderSeo?.noindex !== true;
  const canonical =
    typeof builderSeo?.canonical === "string" && /^(\/|https:\/\/)/.test(builderSeo.canonical)
      ? builderSeo.canonical
      : seo.path;

  return {
    title: opts?.absoluteTitle ? { absolute: seo.title } : seo.title,
    description: seo.description,
    alternates: { canonical },
    robots: indexable
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url,
      type: "website",
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images: seo.ogImageUrl ? [seo.ogImageUrl] : undefined,
    },
  };
}

export function cmsWebPageJsonLd(
  page: Pick<
    CmsPage,
    | "slug"
    | "category"
    | "title"
    | "seoTitle"
    | "seoDescription"
    | "ogImageUrl"
    | "bodyHtml"
    | "publishedAt"
    | "updatedAt"
  >,
) {
  const seo = resolveCmsSeoFields(page);
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: seo.title,
    description: seo.description,
    url: `${siteUrl}${seo.path === "/" ? "" : seo.path}`,
    ...(seo.ogImageUrl ? { image: seo.ogImageUrl } : {}),
    dateModified: (page.updatedAt ?? page.publishedAt)?.toISOString?.() ?? undefined,
    isPartOf: {
      "@type": "WebSite",
      name: "Docbook",
      url: siteUrl,
    },
  };
}
