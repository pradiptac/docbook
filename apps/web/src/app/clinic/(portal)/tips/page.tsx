import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getOwnedClinic,
  listOwnTips,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { OwnTipsBoard } from "@/components/engagement/own-tips-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/tips");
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
  const data = await listOwnTips(prisma, ctx.me.user.id, "clinic", 500);
  return <OwnTipsBoard scope="clinic" initial={data} />;
}

export default function ClinicTipsPage() {
  return (
    <>
      <PageHeader
        title="Health tips"
        description="Short tips for patients who have visited your clinic, like a health camp or seasonal advice. They show as Today's tip on their Home page."
      />
      <Suspense
        fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
