import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PageHeader } from "@/components/ui/page-header";
import { MedicineBoard } from "@/components/engagement/medicine-board";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/medicines");
  return (
    <>
      <PageHeader className="uv-fade-up" title={t("engage.medicines")} description={t("engage.medicinesHint")} />
      <MedicineBoard />
    </>
  );
}

export default function PatientMedicinesPage() {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
