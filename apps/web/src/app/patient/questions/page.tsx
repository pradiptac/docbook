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
import { DataList } from "@/components/ui/data-list/data-list";

const STATUS: Record<string, MessageKey> = {
  PENDING: "qa.sPending",
  APPROVED: "qa.sApproved",
  ANSWERED: "qa.sAnswered",
  REJECTED: "qa.sRejected",
};

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/questions");
  const [{ t }, rows] = await Promise.all([getTranslator(), listMyQuestions(prisma, ctx.me.user.id, { take: 500 })]);
  const ask = (
    <Link href="/questions/ask" className="uv-btn-primary h-9 text-sm">
      <MessageCircleQuestion className="size-4" aria-hidden />
      {t("qa.askCta")}
    </Link>
  );
  const answer = (r: (typeof rows)[number]) =>
    r.status === "ANSWERED" ? (
      <Link href={`/questions/${r.slug}`} className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
        {t("qa.viewAnswer")}
        <ArrowUpRight className="size-3.5" aria-hidden />
      </Link>
    ) : null;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader className="uv-fade-up" eyebrow={t("qa.eyebrow")} title={t("qa.myQuestions")} description={t("qa.myIntro")} actions={ask} />
      {rows.length === 0 ? (
        <EmptyState art="chat" icon={<MessageCircleQuestion aria-hidden />} title={t("qa.noMine")} description={t("qa.emptyHint")} action={ask} />
      ) : (
        <DataList
          listId="patient-questions"
          label={t("qa.myQuestions")}
          cardsClassName="uv-panel flex flex-col divide-y divide-border p-0"
          columns={[
            { id: "date", header: t("engage.hDate") },
            { id: "question", header: t("tourism.req.question") },
            { id: "speciality", header: t("qa.fSpeciality") },
            { id: "status", header: t("table.colStatus") },
            { id: "reason", header: t("tourism.reason") },
            { id: "actions", header: t("qa.viewAnswer"), actions: true },
          ]}
          rows={rows.map((r) => ({
            id: r.id,
            cells: {
              date: { v: shortDate(r.createdAt), sort: String(r.createdAt) },
              question: { v: r.title, node: <span className="font-medium">{r.title}</span> },
              speciality: { v: r.speciality },
              status: {
                v: t(STATUS[r.status] ?? "qa.sPending"),
                node: <StatusChip status={r.status} label={t(STATUS[r.status] ?? "qa.sPending")} />,
              },
              reason: { v: r.status === "REJECTED" ? r.rejectionReason : null },
              actions: { v: null, node: answer(r) },
            },
            card: (
            <div className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3">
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
                {answer(r)}
              </div>
            </div>
            ),
          }))}
        />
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
