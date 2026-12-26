import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Footprints } from "lucide-react";
import { prisma } from "@docbook/database";
import { myFalls, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { FallsPanel } from "@/components/falls/falls-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/falls");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t } = await getTranslator();
  const data = await myFalls(prisma, ctx.me.user.id);
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-peach-soft text-hue-peach">
          <Footprints className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("engage.fallsTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("engage.fallsIntro")}
          </p>
        </div>
      </div>
      <FallsPanel initial={data} mode="self" />
    </div>
  );
}

/** Plan M2: falls, home safety checklist and the yearly fall-risk check. */
export default function FallsPage() {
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
