import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowUpRight, Clock3, FilePlus2, NotebookPen } from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import { prisma } from "@docbook/database";
import { listMyArticles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { StatusChip } from "@/components/community/status-chip";
import { shortDate } from "@/components/community/format";
import { getTranslator } from "@/lib/i18n/server-t";
import { DataList } from "@/components/ui/data-list/data-list";

const STATUS_KEY: Record<string, MessageKey> = {
  DRAFT: "articles.sDraft",
  SUBMITTED: "articles.sSubmitted",
  CHANGES_REQUESTED: "articles.sChanges",
  PUBLISHED: "articles.sPublished",
  ARCHIVED: "articles.sArchived",
};

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/articles");
    const [{ t }, data] = await Promise.all([getTranslator(), listMyArticles(prisma, ctx.me.user.id, 1000).catch(() => null)]);
  if (!data) redirect("/register/doctor");
  return (
    <div className="flex flex-col gap-4">
      {!data.verified ? (
        <p className="flex items-start gap-2 rounded-2xl border border-warning/30 bg-warning-soft/70 px-4 py-3 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          {t("articles.notVerified")}
        </p>
      ) : null}
      {data.items.length ? (
        <DataList
          listId="doctor-articles"
          label={t("articles.dTitle")}
          columns={[
            { id: "title", header: t("articles.fTitle") },
            { id: "status", header: t("table.colStatus") },
            { id: "speciality", header: t("qa.fSpeciality") },
            { id: "minutes", header: t("table.colReadMin"), align: "right" },
            { id: "updated", header: t("table.colUpdated") },
            { id: "note", header: t("tourism.req.note") },
            { id: "actions", header: t("articles.open"), actions: true },
          ]}
          cardsClassName="flex flex-col gap-2.5"
          rows={data.items.map((a) => ({
            id: a.id,
            cells: {
              title: {
                v: a.title,
                node: (
                  <Link href={`/doctor/articles/${a.id}`} className="font-medium hover:text-brand">
                    {a.title}
                  </Link>
                ),
              },
              status: {
                v: t(STATUS_KEY[a.status] ?? "articles.sDraft"),
                node: <StatusChip status={a.status} label={t(STATUS_KEY[a.status] ?? "articles.sDraft")} />,
              },
              speciality: { v: a.speciality },
              minutes: { v: a.readingMinutes, node: t("articles.minRead", { n: a.readingMinutes }) },
              updated: { v: shortDate(a.updatedAt), sort: new Date(a.updatedAt).getTime() },
              note: { v: a.status === "CHANGES_REQUESTED" ? a.reviewNote : null },
              actions: {
                v: null,
                node:
                  a.status === "PUBLISHED" ? (
                    <Link href={`/health/${a.slug}`} className="text-brand hover:underline">
                      {t("articles.view")}
                    </Link>
                  ) : undefined,
              },
            },
            card: (
              <div>
                <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center">
                  <span className="relative hidden aspect-[16/9] w-32 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-brand-soft via-info-soft to-success-soft sm:block">
                    {a.coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.coverImageUrl} alt="" className="size-full object-cover" loading="lazy" />
                    ) : (
                      <NotebookPen className="absolute inset-0 m-auto size-6 text-brand/60" aria-hidden />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <StatusChip status={a.status} label={t(STATUS_KEY[a.status] ?? "articles.sDraft")} />
                      {a.speciality ? <span className="text-xs text-muted-foreground">{a.speciality}</span> : null}
                    </p>
                    <Link
                      href={`/doctor/articles/${a.id}`}
                      className="mt-1 block truncate font-semibold text-foreground hover:text-brand"
                    >
                      {a.title}
                    </Link>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock3 className="size-3.5" aria-hidden />
                        {t("articles.minRead", { n: a.readingMinutes })}
                      </span>
                      <span>{t("articles.updatedOn", { date: shortDate(a.updatedAt) })}</span>
                    </p>
                    {a.status === "CHANGES_REQUESTED" && a.reviewNote ? (
                      <p className="mt-2 line-clamp-2 rounded-lg bg-warning-soft/70 px-2.5 py-1.5 text-[13px] text-foreground">
                        {a.reviewNote}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {a.status === "PUBLISHED" ? (
                      <Link href={`/health/${a.slug}`} className="uv-btn-secondary h-9 gap-1 rounded-lg px-3 text-sm">
                        {t("articles.view")}
                        <ArrowUpRight className="size-3.5" aria-hidden />
                      </Link>
                    ) : null}
                    <Link href={`/doctor/articles/${a.id}`} className="uv-btn-secondary h-9 rounded-lg px-3 text-sm">
                      {a.status === "DRAFT" || a.status === "CHANGES_REQUESTED" ? t("qa.dEdit") : t("articles.open")}
                    </Link>
                  </div>
                </div>
              </div>
            ),
          }))}
        />
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-dashed border-border bg-card p-5 sm:p-6">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-hue-teal-soft text-hue-teal">
            <NotebookPen className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
            <p className="font-semibold">{t("articles.dEmpty")}</p>
            <p className="max-w-md text-sm text-muted-foreground">{t("articles.dEmptyHint")}</p>
            <Link href="/doctor/articles/new" className="uv-btn-primary mt-2 h-10 gap-2 rounded-xl px-4 text-sm font-semibold">
              <FilePlus2 className="size-4" aria-hidden />
              {t("articles.dNew")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default async function DoctorArticlesPage() {
  const { t } = await getTranslator();
  return (
    <>
      <PageHeader
        title={t("articles.dTitle")}
        description={t("articles.dIntro")}
        actions={
          <Link href="/doctor/articles/new" className="uv-btn-primary h-10 gap-2 rounded-xl px-4 text-sm font-semibold">
            <FilePlus2 className="size-4" aria-hidden />
            {t("articles.dNew")}
          </Link>
        }
      />
      <Suspense fallback={<div className="db-shimmer h-60 rounded-2xl" aria-hidden />}>
        <Content />
      </Suspense>
    </>
  );
}
