import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listSettlements, payoutGstPercent, payoutScheduleNote, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { PayoutsClient } from "./payouts-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/payouts");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const [rows, gstPercent, scheduleNote] = await Promise.all([
    listSettlements(prisma),
    payoutGstPercent(prisma),
    payoutScheduleNote(prisma),
  ]);
  return <PayoutsClient initial={rows} gstPercent={gstPercent} scheduleNote={scheduleNote} />;
}

export default function AdminPayoutsPage() {
  return (
    <>
      <PageHeader
        className="uv-fade-up"
        eyebrow="Super Admin"
        title="Payouts"
        description="Pay doctors and clinics for online-paid visits, less the platform fee, GST on the fee and refunds."
      />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
