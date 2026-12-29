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

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/consults");
  const [{ t }, rows] = await Promise.all([getTranslator(), listPatientConsults(prisma, ctx.me.user.id)]);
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
        <ul className="uv-panel flex flex-col divide-y divide-border p-0">
          {rows.map((r) => (
            <li key={r.id}>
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
            </li>
          ))}
        </ul>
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
