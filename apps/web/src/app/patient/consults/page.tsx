import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, MessageCircle } from "lucide-react";
import { prisma } from "@docbook/database";
import { listPatientConsults } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ConsultStatusBadge } from "@/components/consult/status-badge";
import { inr, istDateTime } from "@/components/consult/format";
import { getTranslator } from "@/lib/i18n/server-t";
import type { MessageKey } from "@docbook/i18n";
import { DataList } from "@/components/ui/data-list/data-list";

const STATUS: Record<string, MessageKey> = {
  PENDING_PAYMENT: "consult.statusPending",
  QUEUED: "consult.statusQueued",
  ACTIVE: "consult.statusActive",
  COMPLETED: "consult.statusCompleted",
  EXPIRED: "consult.statusExpired",
};

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/consults");
  const [{ t }, rows] = await Promise.all([getTranslator(), listPatientConsults(prisma, ctx.me.user.id, undefined, { take: 500 })]);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="uv-fade-up"
        eyebrow={t("consult.eyebrow")}
        title={t("consult.myConsults")}
        actions={
          <Link href="/consult" className="uv-btn-primary h-9 text-sm">
            <MessageCircle className="size-4" aria-hidden />
            {t("consult.consultNow")}
          </Link>
        }
      />
      {rows.length === 0 ? (
        <EmptyState art="video"
          icon={<MessageCircle aria-hidden />}
          title={t("consult.noConsults")}
          description={t("consult.tilesSubtitle")}
          action={
            <Link href="/consult" className="uv-btn-primary h-9 text-sm">
              {t("consult.consultNow")}
            </Link>
          }
        />
      ) : (
        <DataList
          listId="patient-consults"
          label={t("consult.myConsults")}
          cardsClassName="uv-panel flex flex-col divide-y divide-border p-0"
          columns={[
            { id: "date", header: t("engage.hDate") },
            { id: "topic", header: t("articles.fTopic") },
            { id: "doctor", header: t("home.doctor") },
            { id: "fee", header: `${t("tourism.fee.price")} (₹)`, align: "right" },
            { id: "status", header: t("table.colStatus") },
          ]}
          rows={rows.map((r) => ({
            id: r.id,
            cells: {
              date: { v: istDateTime(r.createdAt), sort: r.createdAt },
              topic: {
                v: r.topic,
                node: (
                  <Link href={`/patient/consults/${r.id}`} className="font-medium hover:text-brand">
                    {r.topic}
                    {r.unread ? <span className="ml-1.5 rounded-full bg-brand px-1.5 text-[10px] font-semibold text-on-brand">{r.unread}</span> : null}
                    {r.followUpOpen ? <span className="block text-xs font-normal text-muted-foreground">{t("consult.step4")}</span> : null}
                  </Link>
                ),
              },
              doctor: { v: r.doctorName },
              fee: { v: r.feePaise / 100, node: inr(r.feePaise) },
              status: {
                v: t(r.status === "EXPIRED" && r.feePaise === 0 ? "consult.statusExpiredFree" : (STATUS[r.status] ?? "consult.statusCancelled")),
                node: <ConsultStatusBadge status={r.status} free={r.feePaise === 0} />,
              },
            },
            card: (
              <Link href={`/patient/consults/${r.id}`} className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
                  <MessageCircle className="size-4" aria-hidden />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">
                    {r.topic}
                    {r.doctorName ? <span className="font-normal text-muted-foreground"> · {r.doctorName}</span> : null}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {istDateTime(r.createdAt)} · {inr(r.feePaise)}
                    {r.followUpOpen ? ` · ${t("consult.step4")}` : ""}
                  </span>
                </span>
                {r.unread ? (
                  <span className="rounded-full bg-brand px-1.5 text-[10px] font-semibold text-on-brand">{r.unread}</span>
                ) : null}
                <ConsultStatusBadge status={r.status} free={r.feePaise === 0} />
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            ),
          }))}
        />
      )}
    </div>
  );
}

export default function PatientConsultsPage() {
  return (
    <Suspense fallback={<div className="db-shimmer h-60 rounded-2xl" aria-hidden />}>
      <Content />
    </Suspense>
  );
}
