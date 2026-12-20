import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, MessageCircleQuestion } from "lucide-react";
import { prisma } from "@docbook/database";
import { listMyQuestions } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusChip } from "@/components/community/status-chip";
import { shortDate } from "@/components/community/format";
import { getTranslator } from "@/lib/i18n/server-t";

const STATUS: Record<string, MessageKey> = {
  PENDING: "qa.sPending",
  APPROVED: "qa.sApproved",
  ANSWERED: "qa.sAnswered",
  REJECTED: "qa.sRejected",
};

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/questions");
  const [{ t }, rows] = await Promise.all([getTranslator(), listMyQuestions(prisma, ctx.me.user.id)]);
  const ask = (
    <Link href="/questions/ask" className="uv-btn-primary h-9 text-sm">
      <MessageCircleQuestion className="size-4" aria-hidden />
      {t("qa.askCta")}
    </Link>
  );
  return (
    <div className="flex flex-col gap-5">
      <PageHeader className="uv-fade-up" eyebrow={t("qa.eyebrow")} title={t("qa.myQuestions")} description={t("qa.myIntro")} actions={ask} />
      {rows.length === 0 ? (
        <EmptyState art="chat" icon={<MessageCircleQuestion aria-hidden />} title={t("qa.noMine")} description={t("qa.emptyHint")} action={ask} />
      ) : (
        <ul className="uv-panel flex flex-col divide-y divide-border p-0">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="truncate font-medium">{r.title}</p>
                <p className="text-xs text-muted-foreground">
                  {r.speciality} · {shortDate(r.createdAt)}
                  {r.anonymous ? ` · ${t("qa.fAnon")}` : ""}
                </p>
                {r.status === "REJECTED" && r.rejectionReason ? (
                  <p className="text-xs text-muted-foreground">{t("qa.reason", { reason: r.rejectionReason })}</p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <StatusChip status={r.status} label={t(STATUS[r.status] ?? "qa.sPending")} />
                {r.status === "ANSWERED" ? (
                  <Link href={`/questions/${r.slug}`} className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
                    {t("qa.viewAnswer")}
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function PatientQuestionsPage() {
  return (
    <Suspense fallback={<div className="db-shimmer h-60 rounded-2xl" aria-hidden />}>
      <Content />
    </Suspense>
  );
}
