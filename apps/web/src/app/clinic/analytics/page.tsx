import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getClinicAnalytics, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import {
  DayBars,
  EntitlementMeters,
} from "@/components/analytics/usage-bars";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/analytics");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/clinic");
  }

  const data = await getClinicAnalytics(prisma, ctx.me.user.id);

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          {data.clinic.name}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Usage analytics
        </h1>
        <p className="text-muted-foreground">
          Branch bookings over the last 14 days
          {data.plan ? ` · plan ${data.plan.name}` : ""}.
        </p>
        <a
          href="/api/v1/clinics/me/analytics?format=csv"
          className="uv-btn-ghost h-9 w-fit text-sm"
        >
          Download CSV
        </a>
      </div>

      <section className="uv-fade-up-delay uv-panel flex flex-col gap-4 p-5">
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="font-heading text-xl font-medium">Bookings / day</h2>
          <p className="text-sm text-muted-foreground">
            {data.series.total} total · {data.walkInsLast14Days} walk-ins
          </p>
        </div>
        <DayBars days={data.series.days} />
      </section>

      <section className="uv-fade-up-delay-2 grid gap-4 sm:grid-cols-2">
        <div className="uv-panel flex flex-col gap-3 p-5">
          <h2 className="font-heading text-lg font-medium">By branch</h2>
          <ul className="text-sm text-muted-foreground">
            {data.byBranch.map((b) => (
              <li key={b.id} className="flex justify-between gap-2">
                <span>{b.name}</span>
                <span>{b.count}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="uv-panel flex flex-col gap-3 p-5">
          <h2 className="font-heading text-lg font-medium">Plan meters</h2>
          <EntitlementMeters entitlements={data.entitlements} />
        </div>
      </section>

      <Link href="/clinic" className="uv-btn-ghost h-10 w-fit">
        Back to clinic dashboard
      </Link>
    </div>
  );
}

export default function ClinicAnalyticsPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
