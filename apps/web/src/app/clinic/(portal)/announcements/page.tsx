import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { announcementOverview, getOwnedClinic, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { AnnouncementComposer } from "@/components/engagement/announcement-composer";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/announcements");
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
  const data = await announcementOverview(prisma, ctx.me.user.id, "clinic", undefined, 500);
  return <AnnouncementComposer scope="clinic" data={data} />;
}

export default function ClinicAnnouncementsPage() {
  return (
    <>
      <PageHeader
        title="Announcements"
        description="Health camps, new timings or holidays for patients who have visited. Up to 4 a month; patients can opt out."
      />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
