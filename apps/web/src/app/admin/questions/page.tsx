import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Settings2 } from "lucide-react";
import { prisma } from "@docbook/database";
import { listQuestionFormOptions, listQuestionsForModeration, requireRoles, type QuestionStatus } from "@docbook/business-logic";
import { HEALTH_QUESTION_STATUSES } from "@docbook/validation";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/utils";
import { ModerationQueue } from "./moderation-queue";

const LABEL: Record<string, string> = {
  PENDING: "Waiting for review",
  APPROVED: "With doctors",
  ANSWERED: "Answered (public)",
  REJECTED: "Rejected",
};

async function Content({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/questions");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const sp = await searchParams;
  const status = ((HEALTH_QUESTION_STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status : "PENDING") as QuestionStatus;
  const [list, options] = await Promise.all([
    listQuestionsForModeration(prisma, { status, q: sp.q, limit: 200 }),
    listQuestionFormOptions(prisma),
  ]);
  // The list itself can be searched. The server search is only for what did not fit in it.
  const more = Boolean(sp.q) || (list.counts[status] ?? 0) > list.items.length;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="uv-fade-up"
        eyebrow="Super Admin · Content"
        title="Health Q&A moderation"
        description="Approve questions before doctors see them. Approving notifies verified doctors in the speciality; rejecting tells the patient why."
        actions={
          <Link href="/admin/settings?section=community" className="uv-btn-secondary h-9 text-sm">
            <Settings2 className="size-4" aria-hidden />
            Settings
          </Link>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-1.5">
          {HEALTH_QUESTION_STATUSES.map((s) => {
            const on = status === s;
            return (
              <Link
                key={s}
                href={`/admin/questions?status=${s}`}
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
          <form action="/admin/questions" className="flex items-center gap-2">
            <input type="hidden" name="status" value={status} />
            <input name="q" defaultValue={sp.q ?? ""} placeholder="Search all questions" aria-label="Search all questions" className="uv-input h-9 w-56 rounded-lg text-sm" />
          </form>
        ) : null}
      </div>
      <ModerationQueue key={`${status}:${sp.q ?? ""}`} items={list.items} specialities={options.specialities} concerns={options.concerns} />
    </div>
  );
}

export default function AdminQuestionsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  return (
    <Suspense fallback={<div className="db-shimmer h-60 rounded-2xl" aria-hidden />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
