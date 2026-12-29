import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarCheck,
  Eye,
  IndianRupee,
  MousePointerClick,
  Percent,
  Repeat,
  SearchX,
  UserPlus,
  Users,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { getAnalyticsReport, getFirstPartyConfig, getPlatformAnalytics, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { KpiCard, type KpiTrend } from "@/components/ui/kpi-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { BarList, Funnel, ShareBar, TrendChart } from "@/components/analytics/report-charts";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { WeeklyDigestPanel } from "./weekly-digest-panel";
import { formatDateKey } from "@/lib/format-ist";

const RANGES = [7, 30, 90, 365] as const;
const TABS = [
  { id: "overview", label: "Overview" },
  { id: "traffic", label: "Traffic" },
  { id: "search", label: "Search and content" },
  { id: "bookings", label: "Bookings and revenue" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const nf = new Intl.NumberFormat("en-IN");
const rupees = (paise: number) => `₹${nf.format(Math.round(paise / 100))}`;

function delta(pct: number | null): { delta?: string; trend: KpiTrend; hint: string } {
  if (pct === null) return { delta: "New", trend: "up", hint: "no data before" };
  return { delta: `${pct > 0 ? "+" : ""}${pct}%`, trend: pct > 0 ? "up" : pct < 0 ? "down" : "flat", hint: "vs previous period" };
}

function Panel({ title, hue = "teal", icon, children, className, action }: { title: string; hue?: Hue; icon?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cn("uv-panel flex flex-col gap-4 p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-heading text-base font-medium">
          {icon ? <span className={cn("inline-flex size-7 items-center justify-center rounded-lg [&_svg]:size-4", HUE_TILE[hue])}>{icon}</span> : null}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/analytics");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const sp = await searchParams;
  const days = RANGES.includes(Number(sp.days) as (typeof RANGES)[number]) ? Number(sp.days) : 30;
  const tab: Tab = (TABS.find((t) => t.id === sp.tab)?.id ?? "overview") as Tab;
  const [r, platform, config] = await Promise.all([
    getAnalyticsReport(prisma, days),
    tab === "bookings" ? getPlatformAnalytics(prisma) : Promise.resolve(null),
    getFirstPartyConfig(prisma),
  ]);
  const href = (next: { days?: number; tab?: Tab }) => `/admin/analytics?days=${next.days ?? days}&tab=${next.tab ?? tab}`;
  const t = r.totals;

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <p className="uv-label">Super Admin</p>
            <h1 className="font-heading text-4xl font-semibold tracking-tight">Analytics</h1>
            <p className="text-muted-foreground">
              Visitors, searches, the booking funnel and revenue · {formatDateKey(r.range.from)} to {formatDateKey(r.range.to)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Date range" className="inline-flex rounded-xl bg-foreground/[.05] p-1">
              {RANGES.map((d) => (
                <Link
                  key={d}
                  href={href({ days: d })}
                  aria-current={d === days ? "page" : undefined}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    d === days ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {d === 365 ? "1 year" : `${d} days`}
                </Link>
              ))}
            </nav>
            <a href={`/api/v1/admin/analytics/report?days=${days}&format=csv`} className="uv-btn-ghost h-9 text-sm">
              Download CSV
            </a>
          </div>
        </div>
        <nav aria-label="Analytics sections" className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border">
          {TABS.map((x) => (
            <Link
              key={x.id}
              href={href({ tab: x.id })}
              aria-current={x.id === tab ? "page" : undefined}
              className={cn(
                "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                x.id === tab ? "border-brand text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {x.label}
            </Link>
          ))}
        </nav>
        {!config.enabled ? (
          <p className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">
            Visitor counting is off, so traffic numbers stay empty. Turn it on in{" "}
            <Link href="/admin/settings?section=analytics" className="underline">
              Settings → Analytics and tracking
            </Link>
            .
          </p>
        ) : null}
      </div>

      {tab === "overview" ? (
        <div className="uv-fade-up-delay flex flex-col gap-4">
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,12.5rem),1fr))]">
            <KpiCard label="Visitors" value={nf.format(t.visitors)} tone="teal" icon={<Users aria-hidden />} {...delta(r.change.visitors)} />
            <KpiCard label="Page views" value={nf.format(t.views)} tone="sky" icon={<Eye aria-hidden />} {...delta(r.change.views)} />
            <KpiCard label="Bookings" value={nf.format(t.bookings)} tone="peach" icon={<CalendarCheck aria-hidden />} {...delta(r.change.bookings)} />
            <KpiCard label="Visitor to booking" value={t.conversion > 100 ? "—" : `${t.conversion}%`} tone="lavender" icon={<Percent aria-hidden />} hint={t.conversion > 100 ? "too few visitors counted yet" : "bookings per 100 visitors"} />
            <KpiCard label="New accounts" value={nf.format(t.signups)} tone="mint" icon={<UserPlus aria-hidden />} {...delta(r.change.signups)} />
            <KpiCard label="Revenue" value={rupees(t.revenuePaise)} tone="amber" icon={<IndianRupee aria-hidden />} {...delta(r.change.revenue)} />
          </div>
          <Suspense fallback={<div className="uv-panel h-28 animate-pulse" aria-hidden />}>
            <WeeklyDigestPanel />
          </Suspense>
          <Panel title="Visitors, page views and bookings" icon={<MousePointerClick aria-hidden />}>
            <TrendChart series={r.series} />
          </Panel>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="From visit to booking" hue="lavender" icon={<Repeat aria-hidden />}>
              <Funnel steps={r.funnel} />
            </Panel>
            <Panel title="Where visitors come from" hue="sky" icon={<Eye aria-hidden />}>
              <BarList items={r.referrers} empty="No visits recorded yet" />
            </Panel>
          </div>
        </div>
      ) : null}

      {tab === "traffic" ? (
        <div className="uv-fade-up-delay flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard label="Visits" value={nf.format(t.sessions)} tone="teal" icon={<Users aria-hidden />} />
            <KpiCard label="Pages per visit" value={t.pagesPerSession} tone="sky" icon={<Eye aria-hidden />} />
            <KpiCard label="Left after one page" value={`${t.bounceRate}%`} tone="rose" icon={<Repeat aria-hidden />} />
            <KpiCard label="Page views" value={nf.format(t.views)} tone="lavender" icon={<MousePointerClick aria-hidden />} {...delta(r.change.views)} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Most viewed pages" hue="teal">
              <BarList items={r.pages} href={(k) => k} />
            </Panel>
            <Panel title="Pages people land on first" hue="sky">
              <BarList items={r.landing} href={(k) => k} />
            </Panel>
            <Panel title="Referrers" hue="lavender">
              <BarList items={r.referrers} />
            </Panel>
            <Panel title="Campaigns (UTM tags)" hue="peach">
              <BarList items={r.campaigns} empty="No tagged links yet. Add ?utm_source=… to links you share" />
            </Panel>
            <Panel title="Devices" hue="mint">
              <ShareBar items={r.devices} />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Browsers</p>
                  <BarList items={r.browsers} />
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Systems</p>
                  <BarList items={r.os} />
                </div>
              </div>
            </Panel>
            <Panel title="Visitor cities and languages" hue="amber">
              <BarList items={r.cities} empty="Cities appear when visitors share their location" />
              <p className="text-xs font-medium text-muted-foreground">Languages</p>
              <BarList items={r.locales} />
            </Panel>
          </div>
        </div>
      ) : null}

      {tab === "search" ? (
        <div className="uv-fade-up-delay grid gap-4 lg:grid-cols-2">
          <Panel title="What people search for" hue="teal">
            <BarList
              items={r.topSearches.map((s) => ({ key: s.key, count: s.count, note: s.zero ? `${s.zero} with no results` : undefined }))}
              empty="No searches recorded yet"
            />
          </Panel>
          <Panel title="Searches that found nothing" hue="rose" icon={<SearchX aria-hidden />}>
            <p className="-mt-2 text-sm text-muted-foreground">
              Each one is a gap: a speciality, area or topic to add doctors for, or a health article to write.
            </p>
            <BarList items={r.zeroSearches} hue="rose" empty="Every search found something" />
          </Panel>
          <Panel title="Cities people search in" hue="amber">
            <BarList items={r.searchCities} />
          </Panel>
          <Panel title="Steps visitors took" hue="lavender">
            <BarList items={r.events.map((e) => ({ key: e.key.replace(/_/g, " "), count: e.count }))} />
          </Panel>
        </div>
      ) : null}

      {tab === "bookings" ? (
        <div className="uv-fade-up-delay flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard label="Bookings" value={nf.format(t.bookings)} tone="peach" icon={<CalendarCheck aria-hidden />} {...delta(r.change.bookings)} />
            <KpiCard label="Completed visits" value={nf.format(t.completed)} tone="mint" icon={<CalendarCheck aria-hidden />} />
            <KpiCard label="Cancelled or missed" value={nf.format(t.cancelled)} tone="rose" icon={<CalendarCheck aria-hidden />} />
            <KpiCard label="Revenue" value={rupees(t.revenuePaise)} tone="amber" icon={<IndianRupee aria-hidden />} hint={`${nf.format(t.payments)} payments`} />
          </div>
          <Panel title="Bookings per day" hue="peach">
            <TrendChart series={r.series} />
          </Panel>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Visit type" hue="sky">
              <ShareBar items={r.bookings.byModality} />
              <p className="text-xs font-medium text-muted-foreground">Booked through</p>
              <ShareBar items={r.bookings.bySource} />
            </Panel>
            <Panel title="Most booked doctors" hue="teal">
              <BarList items={r.bookings.topDoctors} href={(k) => {
                const d = r.bookings.topDoctors.find((x) => x.key === k);
                return d?.slug ? `/doctor/${d.slug}` : null;
              }} />
            </Panel>
            <Panel title="Revenue by product" hue="amber">
              <BarList
                items={r.revenue.map((x) => ({ key: x.key.toLowerCase().replace(/_/g, " "), count: x.amountPaise, note: `${x.count} paid` }))}
                format={rupees}
                empty="No payments in this period"
              />
            </Panel>
            {platform ? (
              <Panel title="Payments by status (14 days)" hue="lavender">
                <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
                  {platform.payments.map((p) => (
                    <li key={p.status} className="flex items-center justify-between gap-2 py-0.5">
                      <StatusBadge status={p.status} />
                      <span className="tabular-nums">
                        {p.count} · {rupees(p.amountPaise)}
                      </span>
                    </li>
                  ))}
                  {platform.payments.length === 0 ? <li>No payments in the last 14 days.</li> : null}
                </ul>
                <p className="text-xs font-medium text-muted-foreground">Doctors per speciality</p>
                <BarList items={platform.topSpecialities.map((s) => ({ key: s.name, count: s.count }))} />
              </Panel>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}

export default function AdminAnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
