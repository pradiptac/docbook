import { HUE_TILE, hueFor } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { Suspense } from "react";
import { MedicalSpot, spotForConcern } from "@/components/illustrations/medical-spots";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, ListChecks, Search } from "lucide-react";
import { prisma } from "@docbook/database";
import { listActiveHealthConcerns, type PublicHealthConcern } from "@docbook/business-logic";
import { CmsIcon } from "@/components/cms/cms-icons";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { JsonLdScript } from "@/components/seo/json-ld";
import { getTranslator } from "@/lib/i18n/server-t";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { itemListJsonLd } from "@/lib/structured-data";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const branding = await loadPlatformBranding();
  const title = "Find a doctor by problem or body area";
  const description = `Pick what's bothering you, like tooth pain, fever or back pain, and see verified doctors who treat it on ${branding.platformName}.`;
  return {
    title,
    description,
    alternates: { canonical: "/find-by-problem" },
    openGraph: { title, description, type: "website", url: "/find-by-problem" },
  };
}

function concernHref(c: PublicHealthConcern) {
  return `/search?speciality=${encodeURIComponent(c.speciality.slug)}&concern=${encodeURIComponent(c.slug)}`;
}

function ConcernGrid({ list, hindi }: { list: PublicHealthConcern[]; hindi: boolean }) {
  return (
    <ul className="db-stagger grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
      {list.map((c, i) => (
        <li key={c.id} style={{ ["--i" as string]: i }}>
          <Link
            href={concernHref(c)}
            className="group flex h-full gap-3 rounded-2xl border border-border bg-card p-4 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_14px_30px_-20px_rgb(15_42_40/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:hover:translate-y-0"
          >
            {spotForConcern(c.name, c.icon) ? (
              <MedicalSpot name={spotForConcern(c.name, c.icon)!} className="size-12 shrink-0 self-start" />
            ) : (
              <span className={cn("inline-flex size-10 shrink-0 self-start items-center justify-center rounded-xl transition-transform duration-300 group-hover:rotate-[-6deg]", HUE_TILE[hueFor(c.name)])}>
                <CmsIcon name={c.icon} className="size-5" />
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-3">
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px] font-semibold leading-snug text-foreground">
                {hindi && c.hindiName ? c.hindiName : c.name}
              </span>
              {c.hindiName ? (
                <span lang={hindi ? "en" : "hi"} className="text-[13px] text-muted-foreground">
                  {hindi ? c.name : c.hindiName}
                </span>
              ) : null}
            </span>
            <span className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-brand">
              {c.speciality.name}
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function Content() {
  await connection();
  const [{ t, locale }, concerns] = await Promise.all([
    getTranslator(),
    listActiveHealthConcerns(prisma).catch(() => [] as PublicHealthConcern[]),
  ]);
  const hindi = locale === "hi";
  const problems = concerns.filter((c) => c.kind === "PROBLEM");
  const areas = concerns.filter((c) => c.kind === "BODY_AREA");

  return (
    <>
      <JsonLdScript
        data={itemListJsonLd(
          "Problems and body areas",
          concerns.map((c) => ({ name: c.name, path: concernHref(c) })),
        )}
      />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: t("discover.findByProblem"), path: "/find-by-problem" },
        ]}
      />
      <DiscoveryHero motion="feverCool" eyebrow={t("discover.findByProblem")} title={t("discover.findTitle")} subtitle={t("discover.findSubtitle")}>
        <form action="/search" method="get" role="search" className="flex max-w-xl items-center gap-2 rounded-2xl border border-border bg-background p-1.5">
          <label className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5">
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="sr-only">{t("discover.findTitle")}</span>
            <input
              name="q"
              placeholder="daant dard, fever, back pain…"
              enterKeyHint="search"
              autoComplete="off"
              className="h-10 w-full bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </label>
          <button type="submit" className="uv-btn-primary h-10 shrink-0 rounded-xl px-5 text-sm font-semibold">
            {t("discover.findSeeDoctors")}
          </button>
        </form>
        <p className="mt-2 text-[13px] text-muted-foreground">{t("discover.findTypeHint")}</p>
        <Link
          href="/check"
          className="mt-3 inline-flex w-fit items-center gap-2 rounded-full bg-hue-teal-soft px-3.5 py-1.5 text-sm font-medium text-hue-teal transition-opacity hover:opacity-90"
        >
          <ListChecks className="size-4" aria-hidden />
          Not sure? Answer 3 short questions
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </DiscoveryHero>

      {problems.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="problems">
          <h2 id="problems" className="font-sans text-xl font-semibold tracking-[-0.01em] text-foreground">
            {t("discover.findProblems")}
          </h2>
          <ConcernGrid list={problems} hindi={hindi} />
        </section>
      ) : null}

      {areas.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="areas">
          <h2 id="areas" className="font-sans text-xl font-semibold tracking-[-0.01em] text-foreground">
            {t("discover.findBodyAreas")}
          </h2>
          <ConcernGrid list={areas} hindi={hindi} />
        </section>
      ) : null}

      <p className="text-sm text-muted-foreground">
        <Link href="/specialities" className="font-medium text-brand underline-offset-4 hover:underline">
          Browse all specialities
        </Link>
        {" · "}
        <Link href="/check" className="font-medium text-brand underline-offset-4 hover:underline">
          Check what you need
        </Link>
        {" · "}
        <Link href="/cities" className="font-medium text-brand underline-offset-4 hover:underline">
          {t("discover.allCities")}
        </Link>
      </p>
      <p className="rounded-2xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
        This page helps you choose the right kind of doctor. It is not a diagnosis. If you have severe chest pain,
        trouble breathing or another emergency, call 112 or go to the nearest hospital.
      </p>
    </>
  );
}

export default function FindByProblemPage() {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content />
      </Suspense>
    </PublicPage>
  );
}
