import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CalendarPlus, CircleDashed, Footprints, IndianRupee, Smile, Star, Stethoscope, UserX } from "lucide-react";
import { prisma } from "@docbook/database";
import { clinicInsights, getOwnedClinic, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { MiniBars, StatCard, inr } from "@/components/engagement/stat-card";
import { DigestToggle } from "@/components/engagement/digest-toggle";
import { formatDateKey } from "@/lib/format-ist";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/insights");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect(isClinicStaffOnly(ctx.roles) ? "/forbidden?reason=clinic-staff" : "/forbidden");
  }
  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  redirectIfClinicPortalBlocked(
    clinicPortalGate({ roles: ctx.roles, hasClinic: clinic != null, branchCount: clinic?.branches.length ?? 0 }),
  );
  if (!clinic) redirect("/forbidden");
  const data = await clinicInsights(prisma, ctx.me.user.id);
  const t = data.today;
  const weekVisits = data.week.reduce((s, d) => s + d.visits, 0);
  const weekRevenue = data.week.reduce((s, d) => s + d.revenuePaise, 0);
  const maxBranch = Math.max(1, ...t.branches.map((b) => b.visits));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Today, {new Date(`${data.todayDate}T00:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "long", timeZone: "Asia/Kolkata" })}, {formatDateKey(data.todayDate)}
        </p>
        <DigestToggle initial={data.digestEmail} label="Closing-time summary email" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Patients seen" value={t.visits} icon={Stethoscope} hint={t.stillOpen ? `${t.stillOpen} still in the day` : undefined} />
        <StatCard label="Collected online" value={inr(t.revenuePaise)} icon={IndianRupee} />
        <StatCard label="New bookings made" value={t.newBookings} icon={CalendarPlus} />
        <StatCard label="Walk-ins" value={t.walkIns} icon={Footprints} />
        <StatCard label="No-shows" value={t.noShows} icon={UserX} hint={t.cancelled ? `${t.cancelled} cancelled` : undefined} />
        <StatCard label="Open slots left" value={t.stillOpen} icon={CircleDashed} />
        <StatCard label="Reviews today" value={t.reviews.count} icon={Star} hint={t.reviews.avg ? `avg ${t.reviews.avg.toFixed(1)}` : undefined} />
        <StatCard label="Visit score (NPS)" value={t.nps.score ?? "—"} icon={Smile} hint={`${t.nps.responses} ${t.nps.responses === 1 ? "response" : "responses"}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="uv-panel flex flex-col gap-3 p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold">Last 7 days</h2>
            <span className="text-xs text-muted-foreground">
              {weekVisits} visits · {inr(weekRevenue)}
            </span>
          </div>
          <MiniBars data={data.week.map((d) => ({ date: d.date, value: d.visits }))} label="Visits per day" />
        </section>

        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="text-sm font-semibold">Branches today</h2>
          {t.branches.length === 0 ? (
            <p className="text-sm text-muted-foreground">No branches yet.</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {t.branches.map((b) => (
                <li key={b.id} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{b.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {b.visits} seen · {b.noShows} no-show · {inr(b.revenuePaise)}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${(b.visits / maxBranch) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default function ClinicInsightsPage() {
  return (
    <>
      <PageHeader title="Today's summary" description="How the clinic did today, and the week so far." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
