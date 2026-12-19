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
  const { page, doc } = await loadHome();
  const jsonLd = page?.publishedData ? cmsWebPageJsonLd(page) : null;
  return (
    <>
      <CmsPageRenderer
        doc={doc}
        slug="frontpage"
        before={
          <>
            <SiteHeader />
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
