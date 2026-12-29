import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, BadgeCheck, FilePlus2, NotebookPen } from "lucide-react";
import { prisma } from "@docbook/database";
import { listArticlesForEditor, requireRoles, type ArticleStatus } from "@docbook/business-logic";
import { HEALTH_ARTICLE_STATUSES } from "@docbook/validation";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { StatusChip } from "@/components/community/status-chip";
import { shortDate } from "@/components/community/format";
import { cn } from "@/lib/utils";

const LABEL: Record<string, string> = {
  SUBMITTED: "Waiting for review",
  CHANGES_REQUESTED: "Sent back",
  DRAFT: "Drafts",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

const ORDER = ["SUBMITTED", "CHANGES_REQUESTED", "DRAFT", "PUBLISHED", "ARCHIVED"] as const;

const columns = (submitted: boolean): DataListColumn[] => [
  { id: "title", header: "Article" },
  { id: "speciality", header: "Speciality", hiddenByDefault: true },
  { id: "author", header: "Author" },
  { id: "reviewer", header: "Reviewer" },
  { id: "status", header: "Status" },
  { id: "date", header: submitted ? "Sent" : "Updated" },
];

type SP = Promise<{ status?: string; q?: string }>;

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/articles");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const sp = await searchParams;
  const status = ((HEALTH_ARTICLE_STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status : "SUBMITTED") as ArticleStatus;
  const list = await listArticlesForEditor(prisma, { status, q: sp.q, limit: 200 });
  // The list itself can be searched. The server search is only for what did not fit in it.
  const more = Boolean(sp.q) || (list.counts[status] ?? 0) > list.items.length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="uv-fade-up"
        eyebrow="Super Admin · Content"
        title="Health articles"
        description="Review doctor drafts, add a medical reviewer and publish to the public health library. Doctors are told when their article goes live or needs changes."
        actions={
          <>
            <Link href="/health" target="_blank" className="uv-btn-secondary h-9 gap-1.5 text-sm">
              Library
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
            <Link href="/admin/articles/new" className="uv-btn-primary h-9 gap-1.5 text-sm">
              <FilePlus2 className="size-4" aria-hidden />
              New article
            </Link>
          </>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-1.5">
          {ORDER.map((s) => {
            const on = status === s;
            return (
              <Link
                key={s}
                href={`/admin/articles?status=${s}`}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
                  on ? "border-brand bg-brand text-on-brand" : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {LABEL[s]}
                <span className={cn("rounded-full px-1.5 text-[11px] font-semibold", on ? "bg-white/20" : "bg-muted")}>{list.counts[s] ?? 0}</span>
              </Link>
            );
          })}
        </nav>
        {more ? (
          <form action="/admin/articles" className="flex items-center gap-2">
            <input type="hidden" name="status" value={status} />
            <input name="q" defaultValue={sp.q ?? ""} placeholder="Search all titles" aria-label="Search all titles" className="uv-input h-9 w-56 rounded-lg text-sm" />
          </form>
        ) : null}
      </div>
      <DataList
        listId="admin-articles"
        label="Health articles"
        columns={columns(status === "SUBMITTED")}
        rows={list.items.map((a) => {
          const date = status === "SUBMITTED" ? a.submittedAt : a.updatedAt;
          return {
            id: a.id,
            cells: {
              title: {
                v: a.title,
                node: (
                  <>
                    <Link href={`/admin/articles/${a.id}`} className="font-medium text-foreground hover:text-brand hover:underline">
                      {a.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">{[a.speciality, `${a.readingMinutes} min`].filter(Boolean).join(" · ")}</p>
                  </>
                ),
              },
              speciality: { v: a.speciality },
              author: { v: a.author ?? "Editorial team", node: a.author ?? <span className="text-muted-foreground">Editorial team</span> },
              reviewer: {
                v: a.reviewer,
                node: a.reviewer ? (
                  <span className="inline-flex items-center gap-1">
                    <BadgeCheck className="size-3.5 text-success" aria-hidden />
                    {a.reviewer}
                  </span>
                ) : (
                  <span className="text-muted-foreground">None yet</span>
                ),
              },
              status: { v: LABEL[a.status] ?? a.status, node: <StatusChip status={a.status} label={LABEL[a.status] ?? a.status} /> },
              date: { v: shortDate(date), sort: date },
            },
          };
        })}
        empty={
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
            <NotebookPen className="size-7 text-brand" aria-hidden />
            Nothing here right now.
          </div>
        }
      />
    </div>
  );
}

export default function AdminArticlesPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<div className="db-shimmer h-60 rounded-2xl" aria-hidden />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
