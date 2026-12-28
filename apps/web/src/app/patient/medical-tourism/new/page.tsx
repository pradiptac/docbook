import { Suspense } from "react";
import type { Metadata } from "next";
import { prisma } from "@docbook/database";
import { isTourismIntakeFull } from "@docbook/business-logic";
import { PatientPage } from "@/components/layout/patient-page";
import { TourismIntakeFull, TourismNotices, TourismOnlyPatient } from "@/components/tourism/parts";
import { TripRequestForm } from "@/components/tourism/request-form";
import { PageHeader } from "@/components/ui/page-header";
import { isImpersonated } from "@/lib/api-auth";
import { getTranslator } from "@/lib/i18n/server-t";
import { requireTourismUser } from "@/lib/tourism-page";
import { loadRequestOptions } from "../request-options";

export const metadata: Metadata = { title: "New trip request", robots: { index: false, follow: false } };

async function Content() {
  const ctx = await requireTourismUser("/patient/medical-tourism/new");
  const { t, locale } = await getTranslator();
  const { email, phone } = ctx.me.user;
  if (isImpersonated(ctx.session)) {
    return (
      <>
        <PageHeader className="uv-fade-up" title={t("tourism.newTitle")} />
        <TourismOnlyPatient t={t} />
      </>
    );
  }
  if (await isTourismIntakeFull(prisma)) {
    return (
      <>
        <PageHeader className="uv-fade-up" title={t("tourism.newTitle")} />
        <TourismIntakeFull t={t} />
        <TourismNotices t={t} />
      </>
    );
  }
  return (
    <>
      <PageHeader className="uv-fade-up" title={t("tourism.newTitle")} description={t("tourism.newHint")} />
      <TripRequestForm
        options={await loadRequestOptions(locale)}
        initial={{
          treatmentInterest: "",
          city: "",
          travelFrom: "",
          travelTo: "",
          partySize: 1,
          preferredLanguage: locale,
          homeCountry: "",
          contactPhone: phone ?? "",
          // Accounts made by phone have a placeholder address.
          contactEmail: /\.(local|invalid)$|@phone\./.test(email) ? "" : email,
          accessibilityNeeds: "",
          summary: "",
        }}
      />
      <TourismNotices t={t} />
    </>
  );
}

export default function NewTripRequestPage() {
  return (
    <PatientPage>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </PatientPage>
  );
}
