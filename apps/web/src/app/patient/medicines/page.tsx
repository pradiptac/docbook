import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PageHeader } from "@/components/ui/page-header";
import { MedicineBoard } from "@/components/engagement/medicine-board";
import { prisma } from "@docbook/database";
import { listTimelinePeople } from "@docbook/business-logic";
import { HomeCabinet } from "@/components/engagement/home-cabinet";
import { MedicineListShare } from "@/components/engagement/medicine-list-share";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/medicines");
  const people = await listTimelinePeople(prisma, ctx.me.user.id).catch(() => []);
  return (
    <>
      <PageHeader className="uv-fade-up" title={t("engage.medicines")} description={t("engage.medicinesHint")} />
      <MedicineBoard />
      {/* Plan E3: what is kept at home, and a link to the current list. */}
      <div className="mt-6 flex flex-col gap-4">
        <HomeCabinet />
        <MedicineListShare people={people.map((p) => ({ key: p.key, name: p.key === "self" ? "Me" : p.name }))} />
      </div>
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
