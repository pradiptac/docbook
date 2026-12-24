import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BellRing } from "lucide-react";
import { prisma } from "@docbook/database";
import {
  getOwnedClinic,
  recallCounts,
  recallList,
  requireRoles,
  RECALL_REASONS,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { RecallFilter, RecallList } from "@/components/engagement/recall-list";
import { RecallCampaignPanel } from "@/components/engagement/recall-campaign-panel";

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/recall");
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
  const raw = (await searchParams).reason;
  const reason =
    RECALL_REASONS.find((r) => r === (Array.isArray(raw) ? raw[0] : raw)) ??
    null;
  const all = await recallList(prisma, { clinicId: clinic.id });
  const rows = reason
    ? all.filter((r) => r.reasons.some((x) => x.reason === reason))
    : all;

  return (
    <div className="flex flex-col gap-4">
      {all.length ? <RecallCampaignPanel api="/api/v1/clinics/me" initialReason={reason} doctors={[...new Map(all.map((r) => [r.doctorSlug, { slug: r.doctorSlug, name: r.doctorName }])).values()]} /> : null}
      <RecallFilter
        base="/clinic/recall"
        current={reason}
        counts={recallCounts(all)}
      />
      {rows.length ? (
        <RecallList
          rows={rows}
          endpoint="/api/v1/clinics/me/recall"
          showDoctor
        />
      ) : (
        <EmptyState
          icon={<BellRing aria-hidden />}
          title="No one to call back"
          description="Patients seen at your clinic with an overdue follow-up, who feel worse, or whose medicines are running out appear here."
        />
      )}
    </div>
  );
}

export default function ClinicRecallPage({
  searchParams,
}: {
  searchParams: SP;
}) {
  return (
    <>
      <PageHeader
        title="Recall list"
        description="Patients of your clinic who should come back but have not booked."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
