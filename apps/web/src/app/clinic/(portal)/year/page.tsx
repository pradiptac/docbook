import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  clinicYear,
  getOwnedClinic,
  requireRoles,
  reviewYear,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { YearReview, pickYear } from "@/components/engagement/year-review";

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/year");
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
  const now = new Date();
  const { year, years } = pickYear(
    (await searchParams).y,
    now.getFullYear(),
    reviewYear(now),
  );
  const r = await clinicYear(prisma, clinic.id, year);
  const bits = [
    r.busiestMonth ? `Busiest month: ${r.busiestMonth}` : null,
    r.busiestWeekday ? `busiest day: ${r.busiestWeekday}` : null,
  ].filter(Boolean);
  return (
    <YearReview
      base="/clinic/year"
      year={year}
      years={years}
      stats={r.stats}
      monthly={r.monthly}
      highlight={bits.length ? `${bits.join(" · ")}.` : null}
      cardHref={`/api/v1/clinics/me/year/card?y=${year}`}
      hasData={r.hasData}
      emptyText={`No completed visits at your clinic in ${year}.`}
    />
  );
}

export default function ClinicYearPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHeader
        title="Your clinic's year"
        description="Visits, no-shows, recall bookings, feedback and stock. Download the card to share it with your team."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
