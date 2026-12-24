import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Sparkles } from "lucide-react";
import { prisma } from "@docbook/database";
import { patientYear, reviewYear } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { YearReview, pickYear } from "@/components/engagement/year-review";

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/year");
  const now = new Date();
  const { year, years } = pickYear(
    (await searchParams).y,
    now.getFullYear(),
    reviewYear(now),
  );
  const r = await patientYear(prisma, ctx.me.user.id, year, now);
  const bits = [
    r.busiestMonth ? `Most visits in ${r.busiestMonth}` : null,
    r.topSpeciality ? `most care from ${r.topSpeciality}` : null,
    r.doctors.length ? `seen by ${r.doctors.slice(0, 3).join(", ")}` : null,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-teal-soft text-hue-teal">
          <Sparkles className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Your {year} in health
          </h1>
          <p className="text-sm text-muted-foreground">
            For you and your family. The card shows counts only, nothing about
            your health.
          </p>
        </div>
      </div>
      <YearReview
        base="/patient/year"
        year={year}
        years={years}
        stats={r.stats}
        monthly={r.monthly}
        highlight={
          bits.length
            ? `${bits.join(", ")}.`.replace(/^./, (c) => c.toUpperCase())
            : null
        }
        next={r.next}
        cardHref={`/api/v1/me/year/card?y=${year}`}
        hasData={r.hasData}
        emptyText={`Nothing recorded for ${year} yet. Visits, readings and vaccines you add show up here.`}
      />
    </div>
  );
}

export default function PatientYearPage({
  searchParams,
}: {
  searchParams: SP;
}) {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
