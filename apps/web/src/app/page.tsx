import { cache } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  defaultHomeDoc,
  getFrontpageCms,
  getPublishedBuilderDoc,
  publishedDocOf,
} from "@docbook/business-logic";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooterServer } from "@/components/marketing/site-footer-server";
import { CmsPageRenderer } from "@/components/cms/page-renderer";
import { cmsWebPageJsonLd, metadataFromCmsPage } from "@/lib/cms-metadata";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { loadSeoConfig } from "@/lib/seo-config";
import { jsonLdHtml, siteEntityJsonLd } from "@/lib/structured-data";

/** The home page as built in Admin → CMS → Page builder (or the default layout). */
const loadHome = cache(async () => {
  await connection();
  try {
    const page = await getFrontpageCms(prisma);
    const live = await getPublishedBuilderDoc(prisma, page.slug);
    return { page: live?.page ?? page, doc: live?.doc ?? publishedDocOf(page) ?? defaultHomeDoc() };
  } catch {
    return { page: null, doc: defaultHomeDoc() };
  }
});

export async function generateMetadata(): Promise<Metadata> {
  const { page } = await loadHome();
  if (page?.publishedData) {
    return metadataFromCmsPage(page, { absoluteTitle: true });
  }
  return { alternates: { canonical: "/" } };
}

export default async function HomePage() {
  const [{ page, doc }, seo, branding] = await Promise.all([loadHome(), loadSeoConfig(), loadPlatformBranding()]);
  const jsonLd = page?.publishedData ? cmsWebPageJsonLd(page) : null;
  const entity = siteEntityJsonLd({
    name: branding.platformName || "Docbook",
    description: seo.defaultDescription ?? branding.tagline,
    logoUrl: seo.org.logoUrl ?? branding.logoUrl,
    legalName: seo.org.legalName,
    sameAs: seo.org.sameAs,
    email: seo.org.email ?? branding.supportEmail,
    phone: seo.org.phone ?? branding.supportPhone,
    address: seo.org.address,
  });
  return (
    <>
      <CmsPageRenderer
        doc={doc}
        slug="frontpage"
        extraFaq={seo.homeFaq}
        before={
          <>
            <SiteHeader />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(entity) }} />
            {jsonLd ? (
              <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
              />
            ) : null}
          </>
        }
        after={<SiteFooterServer />}
      />
    </>
  );
}
