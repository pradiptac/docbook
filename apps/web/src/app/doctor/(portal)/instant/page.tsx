import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getDoctorInstantQueue } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { getTranslator } from "@/lib/i18n/server-t";
import { InstantDashboard, type QueueData } from "./instant-dashboard";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/instant");
  const data = await getDoctorInstantQueue(prisma, ctx.me.user.id).catch(() => null);
  if (!data) redirect("/register/doctor");
  return <InstantDashboard initial={data as QueueData} />;
}

export default async function DoctorInstantPage() {
  const { t } = await getTranslator();
  return (
    <>
      <PageHeader title={t("consult.dTitle")} description={t("consult.dIntro")} />
      <Suspense fallback={<div className="h-60 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
