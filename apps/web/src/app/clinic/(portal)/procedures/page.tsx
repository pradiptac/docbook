import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  clinicProcedures,
  getOwnedClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import {
  ProcedureCalendar,
  ProcedureOutcomesPanel,
  RecoveringList,
} from "@/components/procedures/procedure-overview";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/procedures");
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
  const data = await clinicProcedures(prisma, clinic.id);
  return (
    <div className="flex flex-col gap-4">
      <ProcedureCalendar items={data.upcoming} showDoctor />
      <RecoveringList items={data.recovering} />
      <ProcedureOutcomesPanel o={data.outcomes} byDoctor={data.byDoctor} />
      <p className="text-xs text-muted-foreground">
        Wound photos and patients&apos; notes are seen only by the doctor who
        planned the procedure.
      </p>
    </div>
  );
}

export default function ClinicProceduresPage() {
  return (
    <>
      <PageHeader
        title="Procedures"
        description="Procedures planned at your clinic: the calendar, patients recovering at home and how recovery has gone."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
