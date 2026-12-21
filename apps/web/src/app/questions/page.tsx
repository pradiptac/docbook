import { HUE_TILE, hueAt } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, BadgeCheck, MessageCircleQuestion, ShieldCheck, Stethoscope, UserRoundCheck } from "lucide-react";
import { prisma } from "@docbook/database";
import { listPublicQuestions } from "@docbook/business-logic";
import { publicQuestionQuerySchema } from "@docbook/validation";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { NotConsultationNotice } from "@/components/community/care-notices";
import { FilterBar } from "@/components/community/filter-bar";
import { Pager } from "@/components/community/pager";
import { shortDate } from "@/components/community/format";
import { JsonLdScript } from "@/components/seo/json-ld";
import { getTranslator } from "@/lib/i18n/server-t";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { itemListJsonLd } from "@/lib/structured-data";

type SP = Promise<Record<string, string | string[] | undefined>>;

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  await connection();
  const sp = await searchParams;
  const branding = await loadPlatformBranding();
  const title = "Health questions answered by verified doctors";
  const description = `Free answers from verified doctors on ${branding.platformName}. Browse by speciality or ask your own question privately.`;
  const filtered = Boolean(one(sp.q) || one(sp.page));
  return {
    title,
    description,
    alternates: { canonical: one(sp.speciality) ? `/questions?speciality=${encodeURIComponent(one(sp.speciality)!)}` : "/questions" },
    robots: filtered ? { index: false, follow: true } : undefined,
    openGraph: { title, description, type: "website", url: "/questions" },
  };
}

async function Content({ searchParams }: { searchParams: SP }) {
  await connection();
  const raw = await searchParams;
  const parsed = publicQuestionQuerySchema.safeParse({ speciality: one(raw.speciality), q: one(raw.q), page: one(raw.page) });
  const query = parsed.success ? parsed.data : { page: 1 };
  const [{ t }, list, branding] = await Promise.all([
    getTranslator(),
    listPublicQuestions(prisma, query).catch(() => ({ items: [], total: 0, page: 1, pageSize: 20, specialities: [] })),
    loadPlatformBranding(),
  ]);
  const steps = [
    { icon: ShieldCheck, text: t("qa.step1") },
    { icon: UserRoundCheck, text: t("qa.step2") },
    { icon: Stethoscope, text: t("qa.step3") },
  ];
  const specName = list.specialities.find((s) => s.slug === query.speciality)?.name;

  return (
    <>
      <JsonLdScript data={itemListJsonLd("Health questions", list.items.map((q) => ({ name: q.title, path: `/questions/${q.slug}` })))} />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: t("qa.crumb"), path: "/questions" },
        ]}
      />
      <DiscoveryHero motion="breathing"
        eyebrow={
          <>
            <MessageCircleQuestion className="size-3.5" aria-hidden />
            {t("qa.eyebrow")}
          </>
        }
        title={specName ? t("qa.listTitleIn", { speciality: specName }) : t("qa.listTitle")}
        subtitle={t("qa.listSubtitle", { brand: branding.platformName })}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/questions/ask" className="uv-btn-primary h-11 gap-2 rounded-xl px-5 text-sm font-semibold">
            {t("qa.askCta")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
            <BadgeCheck className="size-4 text-brand" aria-hidden />
            {t("qa.heroNote")}
          </span>
        </div>
      </DiscoveryHero>

      <ol className="db-stagger grid gap-2.5 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={i} style={{ ["--i" as string]: i }} className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5">
            <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-xl", HUE_TILE[hueAt(i)])}>
              <s.icon className="size-4" aria-hidden />
            </span>
            <span className="text-sm leading-snug">
              <span className="mr-1 font-semibold text-brand">{i + 1}.</span>
              {s.text}
            </span>
          </li>
        ))}
      </ol>

      <FilterBar
        action="/questions"
        q={query.q ?? ""}
        placeholder={t("qa.searchPlaceholder")}
        searchLabel={t("qa.search")}
        selects={[
          {
            name: "speciality",
            label: t("qa.fSpeciality"),
            value: query.speciality ?? "",
            options: [
              { value: "", label: t("qa.allSpecialities") },
              ...list.specialities.map((s) => ({ value: s.slug, label: `${s.name} (${s.count})` })),
            ],
          },
        ]}
      />

      <section aria-labelledby="qa-results" className="flex flex-col gap-3">
        <h2 id="qa-results" className="text-sm font-medium text-muted-foreground">
          {t("qa.results", { n: list.total })}
        </h2>
        {list.items.length ? (
          <ul className="db-stagger flex flex-col gap-2.5">
            {list.items.map((q, i) => (
              <li key={q.slug} style={{ ["--i" as string]: Math.min(i, 8) }}>
                <Link
                  href={`/questions/${q.slug}`}
                  className="group flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_14px_30px_-20px_rgb(15_42_40/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:hover:translate-y-0 sm:p-5"
                >
                  <span className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-semibold text-brand-ink">{q.speciality.name}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 font-medium text-success">
                      <BadgeCheck className="size-3.5" aria-hidden />
                      {q.answers === 1 ? t("qa.oneAnswer") : t("qa.answersCount", { n: q.answers })}
                    </span>
                    {q.answeredAt ? <span className="text-muted-foreground">{shortDate(q.answeredAt)}</span> : null}
                  </span>
                  <span className="text-[17px] font-semibold leading-snug text-foreground group-hover:text-brand">{q.title}</span>
                  <span className="line-clamp-2 text-sm text-muted-foreground">{q.excerpt}</span>
                  {q.firstDoctor ? (
                    <span className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                      <Stethoscope className="size-3.5 text-brand" aria-hidden />
                      {t("qa.answeredBy", { name: q.firstDoctor })}
                      <ArrowRight className="size-3.5 text-brand transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-start gap-3 rounded-2xl border border-dashed border-border bg-card p-5">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-sky-soft text-hue-sky">
              <MessageCircleQuestion className="size-5" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              <p className="font-semibold">{t("qa.empty")}</p>
              <p className="text-sm text-muted-foreground">{t("qa.emptyHint")}</p>
              <Link href="/questions/ask" className="uv-btn-primary mt-2 h-10 rounded-xl px-4 text-sm font-semibold">
                {t("qa.askCta")}
              </Link>
            </div>
          </div>
        )}
        <Pager
          path="/questions"
          params={{ speciality: query.speciality, q: query.q }}
          page={list.page}
          pageSize={list.pageSize}
          total={list.total}
          prevLabel={t("qa.prev")}
          nextLabel={t("qa.next")}
        />
      </section>

      <NotConsultationNotice />
    </>
  );
}

export default function QuestionsPage({ searchParams }: { searchParams: SP }) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PublicPage>
  );
}
