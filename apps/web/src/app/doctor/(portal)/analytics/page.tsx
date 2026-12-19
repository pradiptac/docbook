import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getDoctorAnalytics, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import {
  DayBars,
  EntitlementMeters,
} from "@/components/analytics/usage-bars";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/analytics");
  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const data = await getDoctorAnalytics(prisma, ctx.me.user.id);

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {t("portal.practice")}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {t("portal.analytics")}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.analyticsSupport")}
          {data.plan ? ` · ${data.plan.name}` : ""}
        </p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- CSV file download, not a page */}
        <a
          href="/api/v1/doctors/me/analytics?format=csv"
          className="uv-btn-ghost h-9 w-fit text-sm"
        >
          {t("portal.exportCsv")}
        </a>
      </div>

      <section className="uv-fade-up-delay uv-panel flex flex-col gap-4 p-5">
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="font-heading text-xl font-medium">{t("portal.bookingsPerDay")}</h2>
          <p className="text-sm text-muted-foreground">
            {data.series.total} total, {data.walkInsLast14Days} walk-ins
          </p>
        </div>
        <DayBars days={data.series.days} />
      </section>

      <section className="uv-fade-up-delay-2 grid gap-4 sm:grid-cols-2">
        <div className="uv-panel flex flex-col gap-3 p-5">
          <h2 className="font-heading text-lg font-medium">{t("portal.byStatus")}</h2>
          <ul className="text-sm text-muted-foreground">
            {Object.entries(data.series.byStatus).map(([status, count]) => (
              <li key={status} className="flex justify-between gap-2">
                <span>{status}</span>
                <span>{count}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="uv-panel flex flex-col gap-3 p-5">
          <h2 className="font-heading text-lg font-medium">{t("portal.planMeters")}</h2>
          <EntitlementMeters entitlements={data.entitlements} />
        </div>
      </section>

      <Link href="/doctor" className="uv-btn-ghost h-10 w-fit">
        {t("portal.backToDoctorDashboard")}
      </Link>
    </div>
  );
}

export default function DoctorAnalyticsPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
