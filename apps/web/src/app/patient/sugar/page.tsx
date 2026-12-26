import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Droplet } from "lucide-react";
import { prisma } from "@docbook/database";
import { mySugar, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { SugarPanel } from "@/components/sugar/sugar-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/sugar");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t } = await getTranslator();
  const data = await mySugar(prisma, ctx.me.user.id);
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-rose-soft text-hue-rose">
          <Droplet className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("engage.sgTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("engage.sgIntro")}</p>
        </div>
      </div>
      <SugarPanel initial={data} />
    </div>
  );
}

/** Plan Q1: Steady sugar, a diabetes and blood pressure companion. */
export default function SugarPage() {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
