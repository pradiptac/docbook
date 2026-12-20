import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getPlatformAnalytics, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { StatusBadge } from "@/components/ui/status-badge";
import { DayBars } from "@/components/analytics/usage-bars";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/analytics");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const data = await getPlatformAnalytics(prisma);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Platform analytics
        </h1>
        <p className="text-muted-foreground">
          Booking volume, speciality coverage, and payments (14 days).
        </p>
        <a
          href="/api/v1/admin/analytics?format=csv"
          className="uv-btn-ghost h-9 w-fit text-sm"
        >
          Download CSV
        </a>
      </div>

      <section className="uv-fade-up-delay uv-panel flex flex-col gap-4 p-5">
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="font-heading text-xl font-medium">Bookings / day</h2>
          <p className="text-sm text-muted-foreground">
            {data.series.total} appointments
          </p>
        </div>
        <DayBars days={data.series.days} />
      </section>

      <section className="uv-fade-up-delay-2 grid gap-4 sm:grid-cols-2">
        <div className="uv-panel flex flex-col gap-3 p-5">
          <h2 className="font-heading text-lg font-medium">Top specialities</h2>
          <ul className="text-sm text-muted-foreground">
            {data.topSpecialities.map((s) => (
              <li key={s.name} className="flex justify-between gap-2">
                <span>{s.name}</span>
                <span>{s.count} doctors</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="uv-panel flex flex-col gap-3 p-5">
          <h2 className="font-heading text-lg font-medium">Payments</h2>
          <ul className="text-sm text-muted-foreground">
            {data.payments.map((p) => (
              <li key={p.status} className="flex items-center justify-between gap-2 py-0.5">
                <StatusBadge status={p.status} />
                <span className="tabular-nums">
                  {p.count} · ₹{(p.amountPaise / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                </span>
              </li>
            ))}
            {data.payments.length === 0 ? (
              <li>No payments in window.</li>
            ) : null}
          </ul>
        </div>
      </section>

      <section className="uv-panel flex flex-col gap-3 p-5" aria-labelledby="by-channel">
        <h2 id="by-channel" className="font-heading text-lg font-medium">Bookings by source</h2>
        <ul className="text-sm text-muted-foreground">
          {data.bookingsByChannel.map((c) => (
            <li key={c.channel} className="flex justify-between gap-2 py-0.5">
              <span>{c.channel === "embed" ? "Booking widget on own sites" : c.channel === "docbook" ? "Docbook site and app" : c.channel}</span>
              <span className="tabular-nums">{c.count}</span>
            </li>
          ))}
          {data.bookingsByChannel.length === 0 ? <li>No bookings in window.</li> : null}
        </ul>
      </section>
    </>
  );
}

export default function AdminAnalyticsPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
