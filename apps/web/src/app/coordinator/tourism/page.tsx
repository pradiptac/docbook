import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { prisma } from "@docbook/database";
import { countTourismQueue, listTourismCasesForStaff, TOURISM_QUEUE_VIEWS, type TourismQueueView } from "@docbook/business-logic";
import { DeskQueue } from "@/components/tourism/desk-queue";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { HUE_BAR, HUE_TILE, type Hue } from "@/lib/hues";
import { getTranslator } from "@/lib/i18n/server-t";
import { orNotFound, requireTourismUser } from "@/lib/tourism-page";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Trip cases" };

const VIEW_HUE: Record<TourismQueueView, Hue> = {
  unassigned: "amber",
  mine: "teal",
  urgent: "rose",
  overdue: "peach",
  open: "sky",
  closed: "lavender",
};

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await requireTourismUser("/coordinator/tourism");
  const userId = ctx.me.user.id;
  // Refuses everyone who is not staff here.
  const { ops, counts } = await orNotFound(countTourismQueue(prisma, userId));
  const sp = await searchParams;
  const views = TOURISM_QUEUE_VIEWS.filter((v) => v in counts);
  const view = views.find((v) => v === sp.view) ?? (ops ? "unassigned" : "mine");
  const search = typeof sp.q === "string" ? sp.q.trim().slice(0, 20) : "";
  // A reference is looked up everywhere, not only in the open tab.
  const filter = search ? { search } : { view };
  const page = await listTourismCasesForStaff(prisma, userId, { ...filter, limit: 100 });
  // The list searches and exports what it holds, so load up to 1000 cases; "Show more" fetches any beyond.
  while (page.nextCursor && page.cases.length < 1000) {
    const next = await listTourismCasesForStaff(prisma, userId, { ...filter, limit: 100, cursor: page.nextCursor });
    page.cases.push(...next.cases);
    page.nextCursor = next.nextCursor;
  }
  const { t } = await getTranslator();

  return (
    <>
      <PageHeader
        className="uv-fade-up"
        title={t("tourism.deskNav")}
        description={t(ops ? "tourism.deskIntroOps" : "tourism.deskIntro")}
        actions={
          <form action="/coordinator/tourism" role="search" className="flex w-full gap-2 sm:w-auto">
            <Input name="q" type="search" defaultValue={search} maxLength={20} aria-label={t("tourism.searchLabel")} placeholder={t("tourism.searchLabel")} className="sm:w-56" />
            <button type="submit" className="uv-btn-secondary h-10 shrink-0 px-3 max-md:min-h-11" aria-label={t("tourism.search")}>
              <Search className="size-4" aria-hidden />
            </button>
          </form>
        }
      />
      <nav aria-label={t("tourism.deskNav")} className="flex gap-1.5 overflow-x-auto pb-1">
        {views.map((v) => {
          const on = !search && v === view;
          return (
            <Link
              key={v}
              href={`/coordinator/tourism?view=${v}`}
              aria-current={on ? "page" : undefined}
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors max-md:h-10",
                on ? cn("border-transparent", HUE_TILE[VIEW_HUE[v]]) : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <span aria-hidden className={cn("size-2 rounded-full", HUE_BAR[VIEW_HUE[v]])} />
              {t(`tourism.view.${v}`)}
              <span className={cn("inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs tabular-nums", on ? "bg-background/60" : "bg-muted")}>{counts[v]}</span>
            </Link>
          );
        })}
      </nav>
      {search ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {t("tourism.searchFor", { q: search })}
          <Link href="/coordinator/tourism" className="font-medium text-brand">
            {t("tourism.clear")}
          </Link>
        </p>
      ) : null}
      <DeskQueue key={search || view} initial={page.cases} nextCursor={page.nextCursor} query={filter} />
    </>
  );
}

export default function CoordinatorDeskPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
