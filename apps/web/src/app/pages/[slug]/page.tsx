import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { cache } from "react";
import {
  getPublishedBuilderDoc,
  resolveCmsSeoFields,
} from "@docbook/business-logic";
import { CmsPageRenderer } from "@/components/cms/page-renderer";
import { SiteFooterServer } from "@/components/marketing/site-footer-server";
import { SiteHeader } from "@/components/layout/site-header";
import {
  cmsWebPageJsonLd,
  metadataFromCmsPage,
} from "@/lib/cms-metadata";

type Props = { params: Promise<{ slug: string }> };

/** Published page (publishing a due scheduled version first). */
const loadLive = cache(async (slug: string) => {
  try {
    const live = await getPublishedBuilderDoc(prisma, slug);
    if (!live || live.page.category === "home" || live.page.category === "template") return null;
    return live;
  } catch {
    return null;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const live = await loadLive(slug);
  if (!live) {
    return { title: "Page not found", robots: { index: false, follow: false } };
  }
  return metadataFromCmsPage(live.page);
}

export default async function PublicCmsPage({ params }: Props) {
  await connection();
  const { slug } = await params;
  const live = await loadLive(slug);
  if (!live) notFound();
  const page = live.page;

  const jsonLdBuilder = cmsWebPageJsonLd(page);
  const builder = (page.publishedData as { builder?: unknown } | null)?.builder ? live : null;
  if (builder) {
    return (
      <>
        <CmsPageRenderer
          doc={builder.doc}
          slug={slug}
          before={
            <>
              <SiteHeader />
              <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdBuilder) }}
              />
            </>
          }
          after={<SiteFooterServer />}
        />
      </>
    );
  }

  const seo = resolveCmsSeoFields(page);
  const published = page.publishedData as { bodyHtml?: string } | null;
  const html = published?.bodyHtml ?? page.bodyHtml ?? "";
  const jsonLd = cmsWebPageJsonLd(page);

  return (
    <div className="relative flex min-h-full flex-1 flex-col bg-[#F8F4ED] text-neutral-950">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <article className="flex flex-col gap-6">
          <header className="flex flex-col gap-3">
            <p className="uv-label">Docbook</p>
            <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance">
              {page.title}
            </h1>
            {seo.description ? (
              <p className="text-base text-pretty text-neutral-600">
                {seo.description}
              </p>
            ) : null}
          </header>
          {html ? (
            <div
              className="prose prose-neutral max-w-none text-[15px] leading-relaxed [&_a]:underline [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-semibold [&_img]:rounded-xl [&_p]:my-3"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <p className="text-muted-foreground">This page has no content yet.</p>
          )}
        </article>
      </main>
      <SiteFooterServer />
    </div>
  );
}
