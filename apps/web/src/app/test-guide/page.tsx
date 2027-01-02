import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { BadgeCheck } from "lucide-react";
import { prisma } from "@docbook/database";
import { listTestGuide, type TestGuideCard } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { GROUP_UI } from "@/components/test-guide/group-ui";
import { DataList } from "@/components/ui/data-list/data-list";
import { HUE_TILE } from "@/lib/hues";
import { getTranslator } from "@/lib/i18n/server-t";
import { cn } from "@/lib/utils";

const title = "Lab test guide";
const description =
  "What common blood, urine and stool tests measure, how to prepare, usual ranges and what a high or low result can mean.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/test-guide" },
  openGraph: { title, description, type: "website", url: "/test-guide" },
};

function Card({ test }: { test: TestGuideCard }) {
  const { icon: Icon, hue } = GROUP_UI[test.group];
  return (
    <Link href={`/test-guide/${test.slug}`} className="uv-panel flex h-full items-start gap-3 p-4 transition-colors hover:border-brand/50">
      <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-xl", HUE_TILE[hue])}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-[15px] font-semibold leading-snug">{test.name}</span>
        <span className="line-clamp-2 text-sm text-muted-foreground">{test.measures}</span>
        <span className="text-xs text-muted-foreground">{test.groupLabel}</span>
      </span>
    </Link>
  );
}

export default async function TestGuideIndexPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [{ t, locale }, { tests, groups }, sp] = await Promise.all([getTranslator(), listTestGuide(prisma), searchParams]);
  const topic = groups.find((g) => g.key === sp.topic)?.key;
  const shown = topic ? tests.filter((x) => x.group === topic) : tests;
  const chip = (active: boolean) =>
    cn(
      "inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm font-medium transition-colors",
      active ? "border-brand bg-brand-soft text-brand-ink" : "border-border bg-card hover:border-brand/50",
    );
  return (
    <PublicPage>
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: t("testGuide.navLabel"), path: "/test-guide" },
        ]}
      />
      <DiscoveryHero motion="labBubbles" title={t("testGuide.navLabel")} subtitle={t("testGuide.intro")} />
      {locale !== "en" ? <p className="text-sm text-muted-foreground">{t("testGuide.englishOnly")}</p> : null}
      <nav aria-label={t("testGuide.allTopics")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0">
        <Link href="/test-guide" className={chip(!topic)} aria-current={topic ? undefined : "page"}>
          {t("testGuide.allTopics")} <span className="tabular-nums text-muted-foreground">{tests.length}</span>
        </Link>
        {groups.map((g) => {
          const { icon: Icon } = GROUP_UI[g.key];
          return (
            <Link
              key={g.key}
              href={`/test-guide?topic=${g.key}`}
              className={chip(topic === g.key)}
              aria-current={topic === g.key ? "page" : undefined}
            >
              <Icon className="size-4" aria-hidden />
              {g.label} <span className="tabular-nums text-muted-foreground">{g.count}</span>
            </Link>
          );
        })}
      </nav>
      <DataList
        key={topic ?? "all"}
        listId="test-guide"
        label={t("testGuide.navLabel")}
        cardsClassName="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
        empty={t("testGuide.empty")}
        columns={[
          { id: "name", header: "Test" },
          { id: "topic", header: "Topic" },
          { id: "sample", header: t("testGuide.sample") },
          { id: "measures", header: t("testGuide.measures") },
          { id: "aka", header: t("testGuide.alsoCalled"), hiddenByDefault: true },
          { id: "reviewed", header: "Reviewed", hiddenByDefault: true },
        ]}
        rows={shown.map((x) => ({
          id: x.slug,
          keywords: x.aka.join(" "),
          card: <Card test={x} />,
          cells: {
            name: {
              v: x.name,
              node: (
                <Link href={`/test-guide/${x.slug}`} className="font-medium text-brand-ink hover:underline">
                  {x.name}
                </Link>
              ),
            },
            topic: { v: x.groupLabel },
            sample: { v: x.sample },
            measures: { v: x.measures },
            aka: { v: x.aka.join(", ") },
            reviewed: {
              v: x.reviewed ? "Yes" : "No",
              node: x.reviewed ? <BadgeCheck className="size-4 text-hue-mint" aria-label="Yes" /> : "No",
            },
          },
        }))}
      />
      <p className="text-sm text-muted-foreground">{t("testGuide.disclaimer")}</p>
    </PublicPage>
  );
}
