import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Leaf } from "lucide-react";
import { prisma } from "@docbook/database";
import { myMind, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { MindPanel } from "@/components/mind/mind-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/mind");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t } = await getTranslator();
  const data = await myMind(prisma, ctx.me.user.id);
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-lavender-soft text-hue-lavender">
          <Leaf className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("engage.mindTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("engage.mindIntro")}
          </p>
        </div>
      </div>
      <MindPanel initial={data} />
    </div>
  );
}

/** Plan P1: Calm mind, a mood and sleep companion. */
export default function MindPage() {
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
