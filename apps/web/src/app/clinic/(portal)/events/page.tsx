import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getOwnedClinic,
  hostEvents,
  QUIT_CAMP_TEMPLATE,
  BREATHE_CAMP_TEMPLATE,
  MIND_CAMP_TEMPLATE,
  SUGAR_CAMP_TEMPLATE,
  JOINT_CAMP_TEMPLATE,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { EventsManager } from "@/components/events/events-manager";

async function Content({ template }: { template?: string }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/events");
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
  const data = await hostEvents(prisma, ctx.me.user.id, "clinic", undefined, 1000);
  return (
    <EventsManager
      apiBase="/api/v1/clinics/me/events"
      approved={data.host.approved}
      initialUpcoming={data.upcoming}
      past={data.past}
      kinds={data.kinds}
      topics={data.topics}
      branches={data.branches}
      preset={
        template === "quit"
          ? { ...QUIT_CAMP_TEMPLATE }
          : template === "breathe"
            ? { ...BREATHE_CAMP_TEMPLATE }
            : template === "mind"
              ? { ...MIND_CAMP_TEMPLATE }
              : template === "sugar"
                ? { ...SUGAR_CAMP_TEMPLATE }
                : template === "joints"
                  ? { ...JOINT_CAMP_TEMPLATE }
                  : null
      }
    />
  );
}

export default async function ClinicEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const { template } = await searchParams;
  return (
    <>
      <PageHeader
        title="Camps and classes"
        description="Run screening camps, health talks and class series at your branches. Patients book online and get reminders."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content template={template} />
      </Suspense>
    </>
  );
}
