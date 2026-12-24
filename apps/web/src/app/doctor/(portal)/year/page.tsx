import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorYear, requireRoles, reviewYear } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { YearReview, pickYear } from "@/components/engagement/year-review";

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/year");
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
  const now = new Date();
  const { year, years } = pickYear(
    (await searchParams).y,
    now.getFullYear(),
    reviewYear(now),
  );
  const r = await doctorYear(prisma, doctor.id, year);
  const bits = [
    r.busiestMonth ? `Busiest month: ${r.busiestMonth}` : null,
    r.busiestWeekday ? `busiest day: ${r.busiestWeekday}` : null,
  ].filter(Boolean);
  return (
    <YearReview
      base="/doctor/year"
      year={year}
      years={years}
      stats={r.stats}
      monthly={r.monthly}
      highlight={bits.length ? `${bits.join(" · ")}.` : null}
      cardHref={`/api/v1/doctors/me/year/card?y=${year}`}
      hasData={r.hasData}
      emptyText={`No completed visits in ${year}.`}
    />
  );
}

export default function DoctorYearPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHeader
        title="Your year in practice"
        description="Patients helped, ratings, referrals and your busiest times. Download the card to share it."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
