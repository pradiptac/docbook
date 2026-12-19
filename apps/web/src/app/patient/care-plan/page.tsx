import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getMyCarePlan } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { CarePlanClient } from "./care-plan-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/care-plan");
  const data = await getMyCarePlan(prisma, ctx.me.user.id);
  // Feature off: the page does not exist for patients.
  if (!data.enabled) notFound();
  const { t } = await getTranslator();
  return (
    <div className="flex flex-col gap-5 sm:gap-7">
      <div className="uv-fade-up flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-4xl">{t("offers.planTitle")}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">{t("offers.planIntro")}</p>
      </div>
      <CarePlanClient initial={data} />
    </div>
  );
}

export default function CarePlanPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">…</p>}>
      <Content />
    </Suspense>
  );
}
