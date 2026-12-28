import { Suspense } from "react";
import type { Metadata } from "next";
import { prisma } from "@docbook/database";
import { getTourismCase, getTourismPlan } from "@docbook/business-logic";
import { PatientPage } from "@/components/layout/patient-page";
import { PlanSheet } from "@/components/tourism/plan-sheet";
import { getTranslator } from "@/lib/i18n/server-t";
import { orNotFound, requireTourismUser } from "@/lib/tourism-page";

export const metadata: Metadata = { title: "Trip plan", robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }> };

async function Content({ params }: Props) {
  const { id } = await params;
  const back = `/patient/medical-tourism/${id}`;
  const userId = (await requireTourismUser(`${back}/plan`)).me.user.id;
  const [c, plan] = await orNotFound(Promise.all([getTourismCase(prisma, userId, id), getTourismPlan(prisma, userId, id)]));
  const { t } = await getTranslator();
  return <PlanSheet plan={plan} reference={c.reference} back={back} t={t} />;
}

export default function TripPlanPage(props: Props) {
  return (
    <PatientPage>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content {...props} />
      </Suspense>
    </PatientPage>
  );
}
