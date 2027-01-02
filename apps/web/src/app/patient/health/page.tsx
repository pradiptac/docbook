import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listFamilyMembers, requireRoles, testGuideByTrackKey } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PageHeader } from "@/components/ui/page-header";
import { HealthRecordBoard } from "@/components/engagement/health-record-board";
import { HealthFactsCard } from "@/components/prescriptions/health-facts-card";
import { LabValuesBoard } from "@/components/engagement/lab-values-board";
import { DoctorReviewsPanel } from "@/components/engagement/report-reviews";
import { LiveSharingCard } from "@/components/tourism/live-sharing-card";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/health");
  try {
    requireRoles(ctx.roles, ["PATIENT", "DOCTOR", "CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }
  const members = await listFamilyMembers(prisma, ctx.me.user.id).catch(() => []);
  const family = members.map((m) => ({
    id: m.id,
    name: m.relationship === "SELF" ? t("engage.hMe") : m.fullName,
    self: m.relationship === "SELF",
  }));

  return (
    <>
      <PageHeader className="uv-fade-up" title={t("engage.healthRecord")} description={t("engage.healthRecordHint")} />
      <LiveSharingCard userId={ctx.me.user.id} />
      {ctx.roles.includes("PATIENT") ? <HealthFactsCard /> : null}
      {ctx.roles.includes("PATIENT") ? <DoctorReviewsPanel /> : null}
      <HealthRecordBoard family={family} />
      <LabValuesBoard family={family} guide={await testGuideByTrackKey(prisma)} />
    </>
  );
}

export default function PatientHealthPage() {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
