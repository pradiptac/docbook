import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorReportReviews, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { ReportReviewInbox } from "@/components/doctor-tools/report-review-inbox";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/report-reviews");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await doctorReportReviews(prisma, ctx.me.user.id).catch(
    () => null,
  );
  if (!data) redirect("/register/doctor");
  return <ReportReviewInbox initial={data} />;
}

export default function ReportReviewsPage() {
  return (
    <>
      <PageHeader
        title="Reports to look at"
        description="Lab reports and scans patients sent you after a visit. Give a quick verdict; they get a notice."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
