import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  BookOpen,
  ClipboardList,
  Clock3,
  FlaskConical,
  HelpCircle,
  LineChart,
  Minus,
  Plus,
  Ruler,
  Stethoscope,
  TestTube,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { AuthorizationError, getTestGuidePage } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { PublicPage } from "@/components/discovery/public-page";
import { PolicySection } from "@/components/privacy/policy-section";
import { GROUP_UI } from "@/components/test-guide/group-ui";
import { formatDate } from "@/lib/format-ist";
import { HUE_TILE } from "@/lib/hues";
import { getTranslator } from "@/lib/i18n/server-t";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string) => {
  await connection();
  try {
    return await getTestGuidePage(prisma, slug);
  } catch (e) {
    if (e instanceof AuthorizationError && e.status === 404) return null;
    throw e;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const test = await load((await params).slug);
  if (!test) return { title: "Test not found", robots: { index: false } };
  const title = `${test.name}: what it means and usual range`;
  const url = `/test-guide/${test.slug}`;
  return {
    title,
    description: test.measures,
    alternates: { canonical: url },
    openGraph: { title, description: test.measures, type: "article", url },
    // Kept out of search engines until a doctor has checked the page.
    ...(test.review ? {} : { robots: { index: false, follow: true } }),
  };
}

function Lines({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}

export default async function TestGuidePage({ params }: Props) {
  const test = await load((await params).slug);
  if (!test) notFound();
  const { t, locale } = await getTranslator();
  const { icon: GroupIcon, hue } = GROUP_UI[test.group];
  return (
    <PublicPage>
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: t("testGuide.navLabel"), path: "/test-guide" },
          { name: test.name, path: `/test-guide/${test.slug}` },
        ]}
      />
      <header className="uv-panel flex flex-col gap-4 p-5 sm:p-7">
        <div className="flex items-start gap-4">
          <span className={cn("inline-flex size-12 shrink-0 items-center justify-center rounded-2xl", HUE_TILE[hue])}>
            <GroupIcon className="size-6" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{test.name}</h1>
            {test.aka.length ? (
              <p className="text-sm text-muted-foreground">
                {t("testGuide.alsoCalled")}: {test.aka.join(", ")}
              </p>
            ) : null}
          </div>
        </div>
        <p className="max-w-3xl text-base">{test.measures}</p>
        <ul className="flex flex-wrap gap-2 text-sm">
          <li>
            <Link
              href={`/test-guide?topic=${test.group}`}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-muted px-3 hover:underline"
            >
              <GroupIcon className="size-4" aria-hidden />
              {test.groupLabel}
            </Link>
          </li>
          <li className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-muted px-3">
            <TestTube className="size-4" aria-hidden />
            {t("testGuide.sample")}: {test.sample}
          </li>
          <li className={cn("inline-flex min-h-8 items-center gap-1.5 rounded-full px-3", HUE_TILE[test.review ? "mint" : "amber"])}>
            {test.review ? <BadgeCheck className="size-4 shrink-0" aria-hidden /> : <Clock3 className="size-4 shrink-0" aria-hidden />}
            {test.review ? (
              <Link href={`/doctor/${test.review.slug}`} className="hover:underline">
                {t("testGuide.reviewedBy", { name: test.review.doctor, date: formatDate(test.review.reviewedAt) })}
              </Link>
            ) : (
              t("testGuide.notReviewed")
            )}
          </li>
        </ul>
        <div className="flex flex-wrap gap-2">
          {test.bookingSearch ? (
            <Link
              href={`/lab-tests?q=${encodeURIComponent(test.bookingSearch)}`}
              className="uv-btn-primary inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold"
            >
              <FlaskConical className="size-4" aria-hidden />
              {t("testGuide.bookTest")}
            </Link>
          ) : null}
          {test.specialityInfo ? (
            <Link
              href={`/search?speciality=${encodeURIComponent(test.specialityInfo.slug)}`}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold hover:border-brand/50"
            >
              <Stethoscope className="size-4" aria-hidden />
              {t("testGuide.findDoctor")}: {test.specialityInfo.name}
            </Link>
          ) : null}
          {test.trackable ? (
            <Link
              href="/patient/health"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold hover:border-brand/50"
            >
              <LineChart className="size-4" aria-hidden />
              {t("testGuide.trackResult")}
            </Link>
          ) : null}
        </div>
      </header>
      {locale !== "en" ? <p className="text-sm text-muted-foreground">{t("testGuide.englishOnly")}</p> : null}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <PolicySection icon={Ruler} hue="sky" title={t("testGuide.ranges")}>
          <dl className="divide-y divide-border">
            {test.ranges.map((r) => (
              <div key={r.who} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2">
                <dt className="text-muted-foreground">{r.who}</dt>
                <dd className="font-semibold tabular-nums">{r.value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-muted-foreground">{t("testGuide.rangesNote")}</p>
        </PolicySection>
        <PolicySection icon={ClipboardList} hue="teal" title={t("testGuide.prepare")}>
          <p>{test.prepare}</p>
        </PolicySection>
        <PolicySection icon={test.yesNo ? Plus : ArrowUp} hue="peach" title={t(test.yesNo ? "testGuide.positive" : "testGuide.high")}>
          <Lines items={test.high} />
        </PolicySection>
        <PolicySection icon={test.yesNo ? Minus : ArrowDown} hue="lavender" title={t(test.yesNo ? "testGuide.negative" : "testGuide.low")}>
          <Lines items={test.low} />
        </PolicySection>
        <PolicySection icon={HelpCircle} hue="mint" title={t("testGuide.why")}>
          <Lines items={test.why} />
        </PolicySection>
        <PolicySection icon={Stethoscope} hue="rose" title={t("testGuide.seeDoctor")}>
          <p>{test.seeDoctor}</p>
        </PolicySection>
      </div>

      {test.related.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-heading text-xl font-semibold">{t("testGuide.related")}</h2>
          <ul className="flex flex-wrap gap-2">
            {test.related.map((r) => (
              <li key={r.slug}>
                <Link
                  href={`/test-guide/${r.slug}`}
                  className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium hover:border-brand/50"
                >
                  {r.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <footer className="flex flex-col gap-1.5 text-sm text-muted-foreground">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <BookOpen className="size-4" aria-hidden />
          {t("testGuide.sources")}:
          {test.sources.map((s, i) => (
            <a key={s} href={s} target="_blank" rel="noopener noreferrer" className="text-brand-ink underline underline-offset-2">
              {s.startsWith("https://medlineplus.gov/") ? "MedlinePlus" : new URL(s).hostname.replace(/^www\./, "")}
              {test.sources.length > 1 ? ` (${i + 1})` : ""}
            </a>
          ))}
        </p>
        <p>{t("testGuide.disclaimer")}</p>
      </footer>
    </PublicPage>
  );
}
