import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getOwnedClinic, listFeedback, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { FeedbackInbox } from "@/components/engagement/feedback-inbox";

type Filter = "all" | "low" | "open";

async function Content({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/feedback");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect(isClinicStaffOnly(ctx.roles) ? "/forbidden?reason=clinic-staff" : "/forbidden");
  }
  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  redirectIfClinicPortalBlocked(
    clinicPortalGate({ roles: ctx.roles, hasClinic: clinic != null, branchCount: clinic?.branches.length ?? 0 }),
  );
  if (!clinic) redirect("/forbidden");
  const filter: Filter = sp.filter === "low" || sp.filter === "open" ? sp.filter : "all";
  const data = await listFeedback(prisma, ctx.me.user.id, "clinic", { filter });
  return <FeedbackInbox scope="clinic" basePath="/clinic/feedback" filter={filter} showDoctor {...data} />;
}

export default function ClinicFeedbackPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  return (
    <>
      <PageHeader
        title="Visit feedback"
        description="Private 0–10 scores after each visit. Low scores alert you so someone can call the patient."
      />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
