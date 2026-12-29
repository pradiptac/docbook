import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listDoctorQuestions } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { getTranslator } from "@/lib/i18n/server-t";
import { DoctorQuestions, type DoctorQuestionsData } from "./doctor-questions";

async function Content({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/questions");
  const sp = await searchParams;
  const tab = sp.tab === "answered" ? "answered" : "open";
  const data = await listDoctorQuestions(prisma, ctx.me.user.id, { tab, limit: 500 }).catch(() => null);
  if (!data) redirect("/register/doctor");
  return <DoctorQuestions key={tab} initial={data as DoctorQuestionsData} />;
}

export default async function DoctorQuestionsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { t } = await getTranslator();
  return (
    <>
      <PageHeader title={t("qa.dTitle")} description={t("qa.dIntro")} />
      <Suspense fallback={<div className="db-shimmer h-60 rounded-2xl" aria-hidden />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
