import { Suspense } from "react";
import { redirect } from "next/navigation";
import { HandHeart } from "lucide-react";
import { prisma } from "@docbook/database";
import { myCheckin, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { CheckinPanel } from "@/components/checkin/checkin-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/check-in");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t } = await getTranslator();
  const data = await myCheckin(prisma, ctx.me.user.id);
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-mint-soft text-hue-mint">
          <HandHeart className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("engage.imokTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("engage.imokOkHint")}
          </p>
        </div>
      </div>
      <CheckinPanel initial={data} mode="self" />
    </div>
  );
}

/** Plan M1: the daily "I'm okay" check-in. */
export default function CheckinPage() {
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
