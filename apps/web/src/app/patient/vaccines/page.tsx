import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Baby, Syringe, UserPlus } from "lucide-react";
import { prisma } from "@docbook/database";
import { listVaccinePlans } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { VaccineTracker } from "@/components/engagement/vaccine-tracker";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/vaccines");
  const data = await listVaccinePlans(prisma, ctx.me.user.id);

  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
          <Syringe className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">{t("engage.vxTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t("engage.vxHint")}</p>
        </div>
      </div>

      {data.needDob.map((m) => (
        <Link key={m.key} href="/patient/family" className="uv-panel flex items-center gap-2 p-3 text-sm hover:border-brand">
          <UserPlus className="size-4 text-brand" aria-hidden />
          {t("engage.vxNeedDob", { name: m.name })}
        </Link>
      ))}

      {data.subjects.length === 0 ? (
        <div className="uv-panel flex items-start gap-3 p-5">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-mint-soft text-hue-mint">
            <Syringe className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">{t("engage.vxEmpty")}</p>
            <Link href="/patient/family" className="uv-btn-primary h-10 px-4 text-sm">
              {t("engage.vxAddChild")}
            </Link>
          </div>
        </div>
      ) : (
        <VaccineTracker initial={data.subjects} />
      )}
      <Link href="/patient/children" className="uv-panel flex items-center gap-3 p-3 text-sm hover:border-brand">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-peach-soft text-hue-peach">
          <Baby className="size-4" aria-hidden />
        </span>
        <span className="flex flex-col">
          <span className="font-medium">Child health</span>
          <span className="text-xs text-muted-foreground">Growth chart and milestones next to the vaccines</span>
        </span>
      </Link>
    </div>
  );
}

export default function VaccinesPage() {
  return (
    <PageShell width="md" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
