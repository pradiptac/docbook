import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { prisma } from "@docbook/database";
import { getIntake } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { fmtDateTime } from "@/lib/status";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { IntakeForm } from "@/components/engagement/intake-form";
import { QueuePosition } from "@/components/engagement/queue-position";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/patient/check-in/${id}`);
  const data = await getIntake(prisma, ctx.me.user.id, id).catch(() => null);
  if (!data) notFound();
  const open = ["CONFIRMED", "CHECKED_IN", "HELD"].includes(data.status);

  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
          <ClipboardList className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">{t("engage.ciTitle")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("engage.ciFor", { doctor: data.doctorName, when: fmtDateTime(data.startsAt) })}
          </p>
          {open ? <QueuePosition appointmentId={data.appointmentId} variant="card" /> : null}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{t("engage.ciHint")}</p>
      <IntakeForm appointmentId={data.appointmentId} initial={data.intake} open={open} />
      <Link href="/patient/appointments" className="uv-btn-ghost h-10 w-fit">
        {t("engage.backToVisits")}
      </Link>
    </div>
  );
}

export default function CheckInPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageShell width="md" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content params={params} />
      </Suspense>
    </PageShell>
  );
}
