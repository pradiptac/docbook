import { Suspense } from "react";
import { MedicalSpot, spotForLabTest } from "@/components/illustrations/medical-spots";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { FlaskConical, Home, MapPin, BookOpen, Search, Timer } from "lucide-react";
import { prisma } from "@docbook/database";
import { listLabCatalogue, listLabFilters, type LabTestCard } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { AddToCart, CartBar } from "@/components/labs/add-to-cart";
import { SAMPLE_KEYS, rupees, turnaround } from "@/components/labs/lab-ui";
import { getTranslator } from "@/lib/i18n/server-t";
import { loadPlatformBranding } from "@/lib/platform-branding";

type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const branding = await loadPlatformBranding();
  const title = "Book lab tests and health checkups";
  const description = `Book blood tests and health packages from partner labs on ${branding.platformName}. Home sample collection where available, reports in your health record.`;
  return { title, description, alternates: { canonical: "/lab-tests" }, openGraph: { title, description, type: "website", url: "/lab-tests" } };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const PAGE = 24;

function TestCard({ test, t }: { test: LabTestCard; t: Awaited<ReturnType<typeof getTranslator>>["t"] }) {
  return (
    <li className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <MedicalSpot name={test.kind === "PACKAGE" ? "firstAid" : spotForLabTest(test.name)} className="size-11 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {test.kind === "PACKAGE" ? (
            <span className="w-fit rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-ink">{t("labs.package")}</span>
          ) : null}
          <Link href={`/lab-tests/${test.slug}`} className="text-[15px] font-semibold leading-snug text-foreground hover:text-brand">
            {test.name}
          </Link>
          <p className="text-xs text-muted-foreground">
            {test.lab.name}
            {test.lab.city ? ` · ${test.lab.city}` : ""}
          </p>
        </div>
        <p className="shrink-0 font-heading text-lg font-semibold tabular-nums">{rupees(test.pricePaise)}</p>
      </div>
      {test.kind === "PACKAGE" && test.includes.length ? (
        <p className="text-xs text-muted-foreground">{t("labs.includesCount", { n: test.includes.length })}</p>
      ) : null}
      <ul className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
        <li className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
          <FlaskConical className="size-3.5" aria-hidden />
          {t(SAMPLE_KEYS[test.sampleType] ?? "labs.sampleOther")}
        </li>
        <li className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
          <Timer className="size-3.5" aria-hidden />
          {turnaround(t, test.turnaroundHours)}
        </li>
        {test.homeCollection ? (
          <li className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-1 text-brand-ink">
            <Home className="size-3.5" aria-hidden />
            {t("labs.homeCollection")}
          </li>
        ) : null}
      </ul>
      <div className="mt-auto pt-1">
        <AddToCart id={test.id} lab={{ slug: test.lab.slug, name: test.lab.name }} />
      </div>
    </li>
  );
}

async function Content({ searchParams }: { searchParams: SP }) {
  await connection();
  const sp = await searchParams;
  const q = one(sp.q).slice(0, 80);
  const concern = one(sp.concern).slice(0, 120);
  const city = one(sp.city).slice(0, 80);
  const kind = one(sp.kind) === "PACKAGE" ? "PACKAGE" : one(sp.kind) === "TEST" ? "TEST" : "";
  const offset = Math.max(0, Math.min(5000, Number(one(sp.offset)) || 0));
  const [{ t }, filters, data] = await Promise.all([
    getTranslator(),
    listLabFilters(prisma),
    listLabCatalogue(prisma, { q: q || undefined, concern: concern || undefined, city: city || undefined, kind: kind || undefined, limit: PAGE, offset }),
  ]);
  if (!data.enabled) notFound();

  const href = (patch: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged = { q, concern, city, kind, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/lab-tests?${s}` : "/lab-tests";
  };

  return (
    <>
      <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: t("labs.title"), path: "/lab-tests" }]} />
      <DiscoveryHero motion="labBubbles" eyebrow={t("labs.eyebrow")} title={t("labs.title")} subtitle={t("labs.subtitle")}>
        <form action="/lab-tests" method="get" role="search" className="flex max-w-2xl flex-col gap-2 rounded-2xl border border-border bg-background p-1.5 sm:flex-row sm:items-center">
          <label className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5">
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="sr-only">{t("labs.searchLabel")}</span>
            <input
              name="q"
              defaultValue={q}
              placeholder={t("labs.searchPlaceholder")}
              enterKeyHint="search"
              autoComplete="off"
              className="h-10 w-full bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2 px-2.5 sm:border-l sm:border-border">
            <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="sr-only">{t("labs.city")}</span>
            <select name="city" defaultValue={city} className="h-10 min-w-0 bg-transparent text-sm text-foreground focus:outline-none">
              <option value="">{t("labs.allCities")}</option>
              {filters.cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          {concern ? <input type="hidden" name="concern" value={concern} /> : null}
          <button type="submit" className="uv-btn-primary h-10 shrink-0 rounded-xl px-5 text-sm font-semibold">
            {t("labs.searchCta")}
          </button>
        </form>
      </DiscoveryHero>
      <Link href="/test-guide" className="inline-flex w-fit items-center gap-2 text-sm font-medium text-brand-ink hover:underline">
        <BookOpen className="size-4" aria-hidden />
        {t("testGuide.navLabel")}: {t("testGuide.intro")}
      </Link>

      {filters.concerns.length ? (
        <section className="flex flex-col gap-2.5" aria-labelledby="by-concern">
          <h2 id="by-concern" className="text-base font-semibold text-foreground">
            {t("labs.byConcern")}
          </h2>
          <ul className="flex flex-wrap gap-2">
            <li>
              <Link
                href={href({ concern: "", offset: "" })}
                aria-current={!concern ? "page" : undefined}
                className={`inline-flex h-9 items-center rounded-full border px-3.5 text-sm ${!concern ? "border-brand bg-brand-soft font-semibold text-brand-ink" : "border-border bg-card hover:border-brand/50"}`}
              >
                {t("labs.allConcerns")}
              </Link>
            </li>
            {filters.concerns.map((c) => (
              <li key={c.slug}>
                <Link
                  href={href({ concern: c.slug, offset: "" })}
                  aria-current={concern === c.slug ? "page" : undefined}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm ${concern === c.slug ? "border-brand bg-brand-soft font-semibold text-brand-ink" : "border-border bg-card hover:border-brand/50"}`}
                >
                  {c.name}
                  <span className="text-xs text-muted-foreground tabular-nums">{c.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3" aria-labelledby="results">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="results" className="text-base font-semibold text-foreground">
            {data.concern ? t("labs.testsFor", { concern: data.concern.name }) : t("labs.allTests")}
            <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">{t("labs.resultCount", { n: data.total })}</span>
          </h2>
          <nav className="flex gap-1 text-sm" aria-label={t("labs.kindFilter")}>
            {(["", "TEST", "PACKAGE"] as const).map((k) => (
              <Link
                key={k || "all"}
                href={href({ kind: k, offset: "" })}
                aria-current={kind === k ? "page" : undefined}
                className={`rounded-lg px-2.5 py-1 ${kind === k ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {k === "" ? t("labs.kindAll") : k === "TEST" ? t("labs.kindTests") : t("labs.kindPackages")}
              </Link>
            ))}
          </nav>
        </div>
        {data.results.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.results.map((test) => (
              <TestCard key={test.id} test={test} t={t} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">{t("labs.noResults")}</p>
        )}
        {data.total > PAGE ? (
          <nav className="flex items-center justify-between gap-3 text-sm" aria-label={t("labs.pages")}>
            {offset > 0 ? (
              <Link href={href({ offset: String(Math.max(0, offset - PAGE)) })} className="uv-btn-secondary h-9 px-3">
                {t("labs.prev")}
              </Link>
            ) : (
              <span />
            )}
            {offset + PAGE < data.total ? (
              <Link href={href({ offset: String(offset + PAGE) })} className="uv-btn-secondary h-9 px-3">
                {t("labs.next")}
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>
      <p className="rounded-2xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">{t("labs.disclaimer")}</p>
      <CartBar />
    </>
  );
}

export default function LabTestsPage({ searchParams }: { searchParams: SP }) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PublicPage>
  );
}
