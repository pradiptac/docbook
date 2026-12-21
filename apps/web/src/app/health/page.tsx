import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { BookOpenText, MessageCircleQuestion, PenLine } from "lucide-react";
import { prisma } from "@docbook/database";
import { listPublicArticles } from "@docbook/business-logic";
import { ARTICLE_AGE_GROUPS, publicArticleQuerySchema } from "@docbook/validation";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { ArticleCard } from "@/components/community/article-card";
import { FilterBar } from "@/components/community/filter-bar";
import { Pager } from "@/components/community/pager";
import { JsonLdScript } from "@/components/seo/json-ld";
import { getTranslator } from "@/lib/i18n/server-t";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { itemListJsonLd } from "@/lib/structured-data";
import { ageGroupLabel } from "./labels";

type SP = Promise<Record<string, string | string[] | undefined>>;

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  await connection();
  const sp = await searchParams;
  const branding = await loadPlatformBranding();
  const title = "Health library: articles written and reviewed by doctors";
  const description = `Clear, practical health articles from verified doctors on ${branding.platformName}. Filter by speciality, age group or topic.`;
  const filtered = Boolean(one(sp.q) || one(sp.page) || one(sp.age) || one(sp.topic));
  return {
    title,
    description,
    alternates: { canonical: one(sp.speciality) ? `/health?speciality=${encodeURIComponent(one(sp.speciality)!)}` : "/health" },
    robots: filtered ? { index: false, follow: true } : undefined,
    openGraph: { title, description, type: "website", url: "/health" },
  };
}

async function Content({ searchParams }: { searchParams: SP }) {
  await connection();
  const raw = await searchParams;
  const parsed = publicArticleQuerySchema.safeParse({
    speciality: one(raw.speciality),
    age: one(raw.age),
    topic: one(raw.topic),
    q: one(raw.q),
    page: one(raw.page),
  });
  const query = parsed.success ? parsed.data : { page: 1 };
  const [{ t }, list, branding] = await Promise.all([
    getTranslator(),
    listPublicArticles(prisma, query).catch(() => ({ items: [], total: 0, page: 1, pageSize: 12, specialities: [], topics: [] })),
    loadPlatformBranding(),
  ]);
  const specName = list.specialities.find((s) => s.slug === query.speciality)?.name;
  const filtered = Boolean(query.speciality || query.age || query.topic || query.q);

  return (
    <>
      <JsonLdScript data={itemListJsonLd("Health articles", list.items.map((a) => ({ name: a.title, path: `/health/${a.slug}` })))} />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: t("articles.crumb"), path: "/health" },
        ]}
      />
      <DiscoveryHero motion="brainCalm"
        eyebrow={
          <>
            <BookOpenText className="size-3.5" aria-hidden />
            {t("articles.eyebrow")}
          </>
        }
        title={specName ? t("articles.listTitleIn", { speciality: specName }) : t("articles.listTitle")}
        subtitle={t("articles.listSubtitle", { brand: branding.platformName })}
      >
        <div className="flex flex-wrap gap-2">
          <Link href="/questions" className="uv-btn-secondary h-10 gap-2 rounded-xl px-4 text-sm">
            <MessageCircleQuestion className="size-4" aria-hidden />
            {t("qa.navLabel")}
          </Link>
          <Link href="/health/write-for-us" className="uv-btn-secondary h-10 gap-2 rounded-xl px-4 text-sm">
            <PenLine className="size-4" aria-hidden />
            {t("articles.writeForUs")}
          </Link>
        </div>
      </DiscoveryHero>

      <FilterBar
        action="/health"
        q={query.q ?? ""}
        placeholder={t("articles.searchPlaceholder")}
        searchLabel={t("qa.search")}
        selects={[
          {
            name: "speciality",
            label: t("qa.fSpeciality"),
            value: query.speciality ?? "",
            options: [{ value: "", label: t("qa.allSpecialities") }, ...list.specialities.map((s) => ({ value: s.slug, label: `${s.name} (${s.count})` }))],
          },
          {
            name: "age",
            label: t("articles.fAge"),
            value: query.age ?? "",
            options: [
              { value: "", label: t("articles.allAges") },
              ...ARTICLE_AGE_GROUPS.filter((g) => g !== "all").map((g) => ({ value: g, label: ageGroupLabel(t, g) })),
            ],
          },
          ...(list.topics.length
            ? [
                {
                  name: "topic",
                  label: t("articles.fTopic"),
                  value: query.topic ?? "",
                  options: [{ value: "", label: t("articles.allTopics") }, ...list.topics.map((x) => ({ value: x.slug, label: `${x.name} (${x.count})` }))],
                },
              ]
            : []),
        ]}
      />

      <section aria-labelledby="hl-results" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="hl-results" className="text-sm font-medium text-muted-foreground">
            {t("articles.results", { n: list.total })}
          </h2>
          {filtered ? (
            <Link href="/health" className="text-sm font-medium text-brand hover:underline">
              {t("articles.clear")}
            </Link>
          ) : null}
        </div>
        {list.items.length ? (
          <ul className="db-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.items.map((a, i) => (
              <li key={a.slug}>
                <ArticleCard a={a} index={i} minRead={t("articles.minRead", { n: a.readingMinutes })} reviewedLabel={t("articles.reviewed")} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-5">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-teal-soft text-hue-teal">
              <BookOpenText className="size-5" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="font-semibold">{t("articles.empty")}</p>
              <p className="text-sm text-muted-foreground">{t("articles.emptyHint")}</p>
            </div>
          </div>
        )}
        <Pager
          path="/health"
          params={{ speciality: query.speciality, age: query.age, topic: query.topic, q: query.q }}
          page={list.page}
          pageSize={list.pageSize}
          total={list.total}
          prevLabel={t("qa.prev")}
          nextLabel={t("qa.next")}
        />
      </section>

      <aside className="flex flex-col items-start gap-3 rounded-3xl border border-brand/25 bg-brand-soft/60 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-foreground">{t("articles.writeForUs")}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("articles.writeForUsHint")}</p>
        </div>
        <Link href="/health/write-for-us" className="uv-btn-primary h-10 shrink-0 gap-2 rounded-xl px-4 text-sm font-semibold">
          <PenLine className="size-4" aria-hidden />
          {t("articles.pCta")}
        </Link>
      </aside>
    </>
  );
}

export default function HealthLibraryPage({ searchParams }: { searchParams: SP }) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PublicPage>
  );
}
