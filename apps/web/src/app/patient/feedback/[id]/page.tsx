import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Smile } from "lucide-react";
import { prisma } from "@docbook/database";
import { getFeedbackRequest } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { fmtDateTime } from "@/lib/status";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { FeedbackForm } from "@/components/engagement/feedback-form";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/patient/feedback/${id}`);
  const data = await getFeedbackRequest(prisma, ctx.me.user.id, id).catch(() => null);
  if (!data) notFound();
  const who = data.clinicName ? `${data.doctorName} · ${data.clinicName}` : data.doctorName;

  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
          <Smile className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">{t("engage.fbTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t("engage.fbFor", { doctor: who, when: fmtDateTime(data.startsAt) })}</p>
        </div>
      </div>
      <FeedbackForm appointmentId={data.appointmentId} initial={data.answer} />
      <Link href="/patient/appointments" className="uv-btn-ghost h-10 w-fit">
        {t("engage.backToVisits")}
      </Link>
    </div>
  );
}

export default function FeedbackPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageShell width="md" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content params={params} />
      </Suspense>
    </PageShell>
  );
}
