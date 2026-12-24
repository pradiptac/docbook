import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BellRing } from "lucide-react";
import { prisma } from "@docbook/database";
import {
  recallCounts,
  recallList,
  requireRoles,
  RECALL_REASONS,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { RecallFilter, RecallList } from "@/components/engagement/recall-list";
import { RecallCampaignPanel } from "@/components/engagement/recall-campaign-panel";

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/recall");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const doctor = await prisma.doctorProfile.findUnique({
    where: { userId: ctx.me.user.id },
    select: { id: true },
  });
  if (!doctor) redirect("/register/doctor");
  const raw = (await searchParams).reason;
  const reason =
    RECALL_REASONS.find((r) => r === (Array.isArray(raw) ? raw[0] : raw)) ??
    null;
  const all = await recallList(prisma, { doctorProfileId: doctor.id });
  const rows = reason
    ? all.filter((r) => r.reasons.some((x) => x.reason === reason))
    : all;

  return (
    <div className="flex flex-col gap-4">
      {all.length ? <RecallCampaignPanel api="/api/v1/doctors/me" initialReason={reason}  /> : null}
      <RecallFilter
        base="/doctor/recall"
        current={reason}
        counts={recallCounts(all)}
      />
      {rows.length ? (
        <RecallList
          rows={rows}
          endpoint="/api/v1/doctors/me/recall"
          openVisitBase="/doctor/consult/"
        />
      ) : (
        <EmptyState
          icon={<BellRing aria-hidden />}
          title="No one to call back"
          description="Patients with an overdue follow-up, who said they feel worse, or whose medicines are running out appear here."
        />
      )}
    </div>
  );
}

export default function DoctorRecallPage({
  searchParams,
}: {
  searchParams: SP;
}) {
  return (
    <>
      <PageHeader
        title="Recall list"
        description="Patients who should come back but have not booked. A reminder sends them a booking link."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
