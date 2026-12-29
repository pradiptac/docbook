import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  clinicHomePlans,
  getOwnedClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { ClinicHomePlans } from "@/components/home-plans/clinic-home-plans";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/home-plans");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect(
      isClinicStaffOnly(ctx.roles)
        ? "/forbidden?reason=clinic-staff"
        : "/forbidden",
    );
  }
  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  redirectIfClinicPortalBlocked(
    clinicPortalGate({
      roles: ctx.roles,
      hasClinic: clinic != null,
      branchCount: clinic?.branches.length ?? 0,
    }),
  );
  if (!clinic) redirect("/forbidden");
  const data = await clinicHomePlans(prisma, clinic.id, undefined, 1000);
  return <ClinicHomePlans data={data} />;
}

export default function ClinicHomePlansPage() {
  return (
    <>
      <PageHeader
        title="Home plans"
        description="Home exercise and diet plans set by your clinic's doctors: how well patients keep them up, and who has gone quiet and may need a call."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
