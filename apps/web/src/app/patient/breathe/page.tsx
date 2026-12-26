import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Wind } from "lucide-react";
import { prisma } from "@docbook/database";
import { myBreathe, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { BreathePanel } from "@/components/breathe/breathe-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/breathe");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t } = await getTranslator();
  const data = await myBreathe(prisma, ctx.me.user.id);
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
          <Wind className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("engage.breatheTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("engage.breatheIntro")}
          </p>
        </div>
      </div>
      <BreathePanel initial={data} />
    </div>
  );
}

/** Plan O1: a breathing companion for asthma and COPD. */
export default function BreathePage() {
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
