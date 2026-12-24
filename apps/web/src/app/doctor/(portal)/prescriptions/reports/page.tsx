import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import {
  prescriptionReport,
  requireRoles,
  rxReportPeriod,
  RX_REPORT_PERIODS,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { RxReportView } from "@/components/prescriptions/rx-report";

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/prescriptions/reports");
  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }
  const doctor = await prisma.doctorProfile.findUnique({
    where: { userId: ctx.me.user.id },
    select: { id: true },
  });
  if (!doctor) redirect("/register/doctor");
  const raw = (await searchParams).days;
  const days = rxReportPeriod(Array.isArray(raw) ? raw[0] : raw);
  const report = await prescriptionReport(
    prisma,
    { doctorProfileId: doctor.id },
    days,
  );

  return (
    <div className="flex flex-col gap-4">
      <nav className="flex flex-wrap gap-1.5" aria-label="Period">
        {RX_REPORT_PERIODS.map((d) => (
          <Link
            key={d}
            href={`/doctor/prescriptions/reports?days=${d}`}
            aria-current={d === days ? "page" : undefined}
            className={`inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium ${
              d === days
                ? "border-brand bg-brand-soft text-brand"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            Last {d} days
          </Link>
        ))}
      </nav>
      <RxReportView report={report} />
    </div>
  );
}

export default function DoctorRxReportsPage({
  searchParams,
}: {
  searchParams: SP;
}) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Prescription report"
        description="How many you write, the medicines you use most, and how often templates save you time."
        actions={
          <Link
            href="/doctor/prescriptions"
            className="uv-btn-ghost h-9 text-sm"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Prescriptions
          </Link>
        }
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
