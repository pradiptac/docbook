import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getTourismCase, isTourismCaseOpen } from "@docbook/business-logic";
import { PatientPage } from "@/components/layout/patient-page";
import { TourismOnlyPatient } from "@/components/tourism/parts";
import { TripRequestForm, UNSURE } from "@/components/tourism/request-form";
import { PageHeader } from "@/components/ui/page-header";
import { isImpersonated } from "@/lib/api-auth";
import { getTranslator } from "@/lib/i18n/server-t";
import { orNotFound, requireTourismUser } from "@/lib/tourism-page";
import { loadRequestOptions } from "../../request-options";

export const metadata: Metadata = { title: "Edit trip request", robots: { index: false, follow: false } };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const here = `/patient/medical-tourism/${id}`;
  const ctx = await requireTourismUser(`${here}/edit`);
  const c = await orNotFound(getTourismCase(prisma, ctx.me.user.id, id));
  if (c.myRole !== "PATIENT" || !isTourismCaseOpen(c.status)) redirect(here);
  const { t, locale } = await getTranslator();
  if (isImpersonated(ctx.session)) {
    return (
      <>
        <PageHeader className="uv-fade-up" eyebrow={c.reference} title={t("tourism.editTitle")} />
        <TourismOnlyPatient t={t} />
      </>
    );
  }
  return (
    <>
      <PageHeader className="uv-fade-up" eyebrow={c.reference} title={t("tourism.editTitle")} />
      <TripRequestForm
        caseId={c.id}
        options={await loadRequestOptions(locale, c.destinationCity)}
        initial={{
          treatmentInterest: c.treatmentInterest ?? "",
          city: c.destinationCity ?? UNSURE,
          travelFrom: c.travelFrom ?? "",
          travelTo: c.travelTo ?? "",
          partySize: c.partySize,
          preferredLanguage: c.preferredLanguage ?? "",
          homeCountry: c.homeCountry ?? "",
          contactPhone: c.contactPhone ?? "",
          contactEmail: c.contactEmail ?? "",
          accessibilityNeeds: c.accessibilityNeeds ?? "",
          summary: c.summary ?? "",
        }}
      />
    </>
  );
}

export default function EditTripRequestPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PatientPage>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content params={params} />
      </Suspense>
    </PatientPage>
  );
}
