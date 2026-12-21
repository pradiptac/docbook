import { HUE_TILE, hueFor } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BadgeCheck, BookOpenText, CalendarPlus, Clock3, Info, MessageCircleQuestion, Stethoscope } from "lucide-react";
import { prisma } from "@docbook/database";
import { getPublicArticle } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { PublicPage } from "@/components/discovery/public-page";
import { ArticleCard } from "@/components/community/article-card";
import { isoDay, shortDate } from "@/components/community/format";
import { JsonLdScript } from "@/components/seo/json-ld";
import { getTranslator } from "@/lib/i18n/server-t";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { healthArticleJsonLd } from "@/lib/structured-data";
import { loadSeoConfig } from "@/lib/seo-config";
import { ageGroupLabel } from "../labels";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const a = await getPublicArticle(prisma, slug).catch(() => null);
  if (!a) return { title: "Article not found", robots: { index: false } };
  return {
    title: a.title,
    description: a.summary.slice(0, 160),
    alternates: { canonical: `/health/${a.slug}` },
    openGraph: {
      title: a.title,
      description: a.summary,
      type: "article",
      url: `/health/${a.slug}`,
      ...(a.coverImageUrl ? { images: [{ url: a.coverImageUrl, alt: a.coverAlt ?? "" }] } : {}),
      ...(a.publishedAt ? { publishedTime: a.publishedAt } : {}),
      modifiedTime: a.updatedAt,
    },
  };
}

type Doc = { name: string; slug: string; photoUrl: string | null; yearsExperience: number | null; specialities: string[] };

function Avatar({ d, size = "size-12" }: { d: Doc; size?: string }) {
  const letters = d.name
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <span className={`inline-flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-brand-soft text-sm font-semibold text-brand-ink`}>
      {d.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={d.photoUrl} alt="" className="size-full object-cover" loading="lazy" />
      ) : (
        <span aria-hidden>{letters || "Dr"}</span>
      )}
    </span>
  );
}

async function Content({ params }: { params: Params }) {
  await connection();
  const { slug } = await params;
  const [{ t }, a, branding, seo] = await Promise.all([getTranslator(), getPublicArticle(prisma, slug).catch(() => null), loadPlatformBranding(), loadSeoConfig()]);
  if (!a) notFound();
  const authorName = a.author?.name ?? t("articles.editorial", { brand: branding.platformName });
  const ages = a.ageGroups.filter((g) => g !== "all");

  return (
    <>
      <JsonLdScript
        data={healthArticleJsonLd({
          path: `/health/${a.slug}`,
          title: a.title,
          description: a.summary,
          image: a.coverImageUrl,
          publishedAt: a.publishedAt,
          updatedAt: a.updatedAt,
          authorName,
          authorPath: a.author ? `/doctor/${a.author.slug}` : null,
          reviewerName: a.reviewer?.name ?? null,
          reviewerPath: a.reviewer ? `/doctor/${a.reviewer.slug}` : null,
          reviewedAt: a.reviewedAt,
          speciality: a.speciality?.name ?? null,
          publisherName: branding.platformName,
          speakable: seo.speakable ? [".speak-title", ".speak-summary"] : undefined,
          disclaimer: seo.medicalReviewNote,
        })}
      />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: t("articles.crumb"), path: "/health" },
          ...(a.speciality ? [{ name: a.speciality.name, path: `/health?speciality=${a.speciality.slug}` }] : []),
          { name: a.title.length > 48 ? `${a.title.slice(0, 46)}…` : a.title, path: `/health/${a.slug}` },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <article className="flex min-w-0 flex-col gap-6">
          <header className="uv-fade-up flex flex-col gap-4">
            <p className="flex flex-wrap items-center gap-2 text-xs">
              {a.speciality ? (
                <Link href={`/health?speciality=${a.speciality.slug}`} className="rounded-full bg-brand-soft px-2.5 py-0.5 font-semibold text-brand-ink hover:underline">
                  {a.speciality.name}
                </Link>
              ) : null}
              {ages.map((g) => (
                <Link key={g} href={`/health?age=${g}`} className="rounded-full border border-border px-2.5 py-0.5 text-muted-foreground hover:text-foreground">
                  {ageGroupLabel(t, g)}
                </Link>
              ))}
            </p>
            <h1 className="speak-title font-sans text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-balance text-foreground sm:text-[40px]">{a.title}</h1>
            <p className="speak-summary max-w-2xl text-[17px] leading-relaxed text-muted-foreground">{a.summary}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-border py-3 text-[13px] text-muted-foreground">
              {a.author ? (
                <Link href={`/doctor/${a.author.slug}`} className="inline-flex items-center gap-2 font-medium text-foreground hover:text-brand">
                  <Avatar d={a.author} size="size-8" />
                  {t("articles.by", { name: a.author.name })}
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2 font-medium text-foreground">
                  <span className="inline-flex size-8 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                    <BookOpenText className="size-4" aria-hidden />
                  </span>
                  {authorName}
                </span>
              )}
              {a.reviewer ? (
                <Link href={`/doctor/${a.reviewer.slug}`} className="inline-flex items-center gap-1 font-medium text-success hover:underline">
                  <BadgeCheck className="size-4" aria-hidden />
                  {t("articles.reviewedBy", { name: a.reviewer.name })}
                </Link>
              ) : null}
              <span className="inline-flex items-center gap-1">
                <Clock3 className="size-3.5" aria-hidden />
                {t("articles.minRead", { n: a.readingMinutes })}
              </span>
              {a.publishedAt ? (
                <time dateTime={isoDay(a.publishedAt)}>{t("articles.publishedOn", { date: shortDate(a.publishedAt) })}</time>
              ) : null}
            </div>
          </header>

          {a.coverImageUrl ? (
            <figure className="db-fade-in-rise overflow-hidden rounded-3xl border border-border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.coverImageUrl} alt={a.coverAlt ?? ""} className="aspect-[16/9] w-full object-cover" fetchPriority="high" />
            </figure>
          ) : null}

          <div className="article-prose" dangerouslySetInnerHTML={{ __html: a.bodyHtml }} />

          {a.topics.length ? (
            <nav aria-label={t("articles.topics")} className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground">{t("articles.topics")}:</span>
              {a.topics.map((x) => (
                <Link key={x.slug} href={`/health?topic=${x.slug}`} className={cn("rounded-full px-3 py-1 text-sm transition-opacity hover:opacity-80", HUE_TILE[hueFor(x.slug)])}>
                  {x.name}
                </Link>
              ))}
            </nav>
          ) : null}

          <p className="flex gap-3 rounded-2xl border border-info/25 bg-info-soft/60 p-4 text-sm leading-relaxed text-foreground">
            <Info className="mt-0.5 size-4.5 shrink-0 text-info" aria-hidden />
            <span>{seo.medicalReviewNote ?? t("articles.disclaimer")}</span>
          </p>
          {a.updatedAt && a.publishedAt && a.updatedAt.slice(0, 10) !== a.publishedAt.slice(0, 10) ? (
            <p className="-mt-3 text-xs text-muted-foreground">{t("articles.updatedOn", { date: shortDate(a.updatedAt) })}</p>
          ) : null}
        </article>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          {a.author ? (
            <section aria-labelledby="about-author" className="rounded-3xl border border-border bg-card p-5">
              <h2 id="about-author" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {t("articles.aboutAuthor")}
              </h2>
              <div className="mt-3 flex items-center gap-3">
                <Avatar d={a.author} />
                <div className="min-w-0">
                  <Link href={`/doctor/${a.author.slug}`} className="font-semibold text-foreground hover:text-brand hover:underline">
                    {a.author.name}
                  </Link>
                  <p className="text-[13px] text-muted-foreground">
                    {[a.author.specialities.slice(0, 2).join(", "), a.author.yearsExperience ? t("qa.yearsExp", { n: a.author.yearsExperience }) : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              <Link href={`/book/${a.author.slug}`} className="uv-btn-primary mt-4 h-10 w-full gap-2 rounded-xl text-sm font-semibold">
                <CalendarPlus className="size-4" aria-hidden />
                {t("qa.bookWith", { name: a.author.name })}
              </Link>
              <Link href={`/doctor/${a.author.slug}`} className="uv-btn-secondary mt-2 h-10 w-full rounded-xl text-sm">
                {t("qa.viewProfile")}
              </Link>
            </section>
          ) : null}
          <div className="rounded-3xl border border-brand/25 bg-brand-soft/70 p-5">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-brand">
                <MessageCircleQuestion className="size-5" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="font-semibold text-foreground">{t("qa.haveQuestion")}</p>
                <p className="text-sm text-muted-foreground">{t("qa.haveQuestionHint")}</p>
              </div>
            </div>
            <Link href="/questions/ask" className="uv-btn-primary mt-3 h-10 w-full rounded-xl text-sm font-semibold">
              {t("qa.askCta")}
            </Link>
            <Link href="/search" className="mt-2 inline-flex w-full items-center justify-center gap-1.5 text-sm font-medium text-brand hover:underline">
              <Stethoscope className="size-4" aria-hidden />
              {t("articles.findDoctor")}
            </Link>
          </div>
        </aside>
      </div>

      {a.related.length ? (
        <section aria-labelledby="related" className="flex flex-col gap-3">
          <h2 id="related" className="font-sans text-lg font-semibold tracking-[-0.01em]">
            {t("articles.related")}
          </h2>
          <ul className="db-stagger grid gap-4 sm:grid-cols-3">
            {a.related.map((r, i) => (
              <li key={r.slug}>
                <ArticleCard a={r} index={i} compact minRead={t("articles.minRead", { n: r.readingMinutes })} reviewedLabel={t("articles.reviewed")} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

export default function ArticlePage({ params }: { params: Params }) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content params={params} />
      </Suspense>
    </PublicPage>
  );
}
