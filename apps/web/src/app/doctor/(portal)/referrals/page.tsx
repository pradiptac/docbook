import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listDoctorReferrals, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { ReferralsBoard } from "@/components/engagement/referrals-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/referrals");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await listDoctorReferrals(prisma, ctx.me.user.id);
  return <ReferralsBoard initial={data} />;
}

export default function DoctorReferralsPage() {
  return (
    <>
      <PageHeader
        title="Referrals"
        description="Patients other doctors sent you, and those you referred. Accept or decline with a note; bookings show up here."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
