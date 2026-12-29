import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarCheck,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  ClipboardCheck,
  Clock,
  FilePlus2,
  Handshake,
  Hourglass,
  Info,
  IndianRupee,
  Plane,
  ShieldCheck,
  Siren,
  Stethoscope,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  getTourismReadiness,
  getTourismReport,
  requireRoles,
  TOURISM_MIN_SAMPLE,
  TOURISM_NO_ANSWER_DAYS,
  TOURISM_QUIET_DAYS,
  TOURISM_REPORT_DAYS,
  type TourismAttentionReason,
  type TourismDuration,
  type TourismRate,
  type TourismReadyState,
} from "@docbook/business-logic";
import { BarList } from "@/components/analytics/report-charts";
import { TourismCard, TourismStatusPill } from "@/components/tourism/parts";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUserContext } from "@/lib/session";
import { formatDateKey } from "@/lib/format-ist";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { getTranslator } from "@/lib/i18n/server-t";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Medical travel report" };

type Props = { searchParams: Promise<{ days?: string }> };

const nf = new Intl.NumberFormat("en-IN");
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const rupees = (paise: number) => money.format(paise / 100);
const NOT_ENOUGH = "Not enough data yet";
const plural = (n: number, one: string, many = `${one}s`) => `${nf.format(n)} ${n === 1 ? one : many}`;

function hours(h: number) {
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  return h < 48 ? `${h} hours` : `${Math.round((h / 24) * 10) / 10} days`;
}

const READY: Record<TourismReadyState, { label: string; hue: Hue; icon: LucideIcon }> = {
  attention: { label: "Needs attention", hue: "amber", icon: CircleAlert },
  ready: { label: "Ready", hue: "mint", icon: CircleCheck },
  optional: { label: "Optional", hue: "sky", icon: CircleDashed },
};

const REASON: Record<TourismAttentionReason, { label: string; hue: Hue; icon: LucideIcon }> = {
  urgent: { label: "Urgent", hue: "rose", icon: Siren },
  no_coordinator: { label: "No coordinator", hue: "lavender", icon: UserX },
  overdue: { label: "Next step late", hue: "amber", icon: Clock },
  quiet: { label: "Nothing new", hue: "sky", icon: Hourglass },
};

const ATTENTION_COLUMNS: DataListColumn[] = [
  { id: "trip", header: "Trip" },
  { id: "status", header: "Stage" },
  { id: "reasons", header: "Why" },
  { id: "age", header: "Open (days)", align: "right" },
  { id: "quiet", header: "Days since last change", align: "right" },
  { id: "due", header: "Next step by" },
];

function Pill({ hue, icon: Icon, children }: { hue: Hue; icon: LucideIcon; children: ReactNode }) {
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap", HUE_TILE[hue])}>
      <Icon className="size-3.5" aria-hidden />
      {children}
    </span>
  );
}

function Line({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <dt className="min-w-0">
        {label}
        {note ? <span className="block text-xs text-muted-foreground">{note}</span> : null}
      </dt>
      <dd className={cn("shrink-0 text-right tabular-nums", value === NOT_ENOUGH ? "text-muted-foreground" : "font-medium")}>{value}</dd>
    </div>
  );
}

const Lines = ({ children }: { children: ReactNode }) => <dl className="divide-y divide-border">{children}</dl>;

/** The number, and always how many it rests on. */
const Time = ({ label, d, what }: { label: string; d: TourismDuration; what: string }) => (
  <Line label={label} value={d.medianHours === null ? NOT_ENOUGH : hours(d.medianHours)} note={`Middle value, from ${nf.format(d.n)} of ${plural(d.of, what)}`} />
);
const Rate = ({ label, r, what }: { label: string; r: TourismRate; what: string }) => (
  <Line label={label} value={r.pct === null ? NOT_ENOUGH : `${r.pct}%`} note={`${nf.format(r.count)} of ${nf.format(r.of)} ${what}`} />
);

async function Content({ searchParams }: Props) {
  // Open while medical tourism is off too: this is where to look before switching it on.
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/travel-report");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const { days: asked } = await searchParams;
  const days = TOURISM_REPORT_DAYS.find((d) => d === Number(asked)) ?? 30;
  const [r, { enabled, items }, { t }] = await Promise.all([
    getTourismReport(prisma, ctx.me.user.id, days),
    getTourismReadiness(prisma, ctx.me.user.id),
    getTranslator(),
  ]);
  const order = Object.keys(READY);
  const sorted = [...items].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
  const waiting = items.filter((i) => i.state === "attention").length;

  return (
    <>
      <PageHeader
        className="uv-fade-up"
        title="Medical travel report"
        description={`${formatDateKey(r.from)} to ${formatDateKey(r.to)}. Counts and case numbers only, no patient names or health details.`}
        actions={
          <nav aria-label="Date range" className="inline-flex rounded-xl bg-foreground/[.05] p-1">
            {TOURISM_REPORT_DAYS.map((d) => (
              <Link
                key={d}
                href={`/admin/travel-report?days=${d}`}
                aria-current={d === days ? "page" : undefined}
                className={cn(
                  "inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-medium transition-colors max-md:min-h-11",
                  d === days ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {d === 365 ? "1 year" : `${d} days`}
              </Link>
            ))}
          </nav>
        }
      />
      {enabled ? null : (
        <p className="flex items-start gap-2.5 rounded-2xl bg-hue-amber-soft px-4 py-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-hue-amber" aria-hidden />
          <span>
            Medical tourism is off, so patients do not see it. Turn it on in{" "}
            <Link href="/admin/settings?section=labs" className="font-medium underline">
              Settings
            </Link>{" "}
            when the list below looks right.
          </span>
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard label="New requests" value={nf.format(r.cases.created)} tone="sky" icon={<FilePlus2 aria-hidden />} hint="In this period" />
        <KpiCard label="Open trips" value={nf.format(r.now.open)} tone="teal" icon={<Plane aria-hidden />} hint="Now" />
        <KpiCard label="Need attention" value={nf.format(r.attention.total)} tone="amber" icon={<CircleAlert aria-hidden />} hint="Now" />
        <KpiCard label="Finished trips" value={nf.format(r.cases.closed)} tone="mint" icon={<CircleCheck aria-hidden />} hint="In this period" />
      </div>

      <TourismCard
        icon={CircleAlert}
        hue="amber"
        title="Trips that need attention"
        hint={`No coordinator, a next step that is late, or nothing new for ${TOURISM_QUIET_DAYS} days. Urgent ones first.`}
      >
        <DataList
          listId="admin-travel-attention"
          label="Trips that need attention"
          columns={ATTENTION_COLUMNS}
          cardsClassName="divide-y divide-border"
          rows={r.attention.rows.map((c) => {
            const body = (
              <>
                <span className="font-medium tabular-nums">{c.reference}</span>
                <TourismStatusPill status={c.status} t={t} />
                {c.reasons.map((x) => (
                  <Pill key={x} hue={REASON[x].hue} icon={REASON[x].icon}>
                    {REASON[x].label}
                  </Pill>
                ))}
                <span className="text-xs text-muted-foreground tabular-nums">
                  Open {plural(c.ageDays, "day")}, last change {c.quietDays ? `${plural(c.quietDays, "day")} ago` : "today"}
                  {c.nextActionDue ? `, next step by ${formatDateKey(c.nextActionDue)}` : ""}
                </span>
              </>
            );
            const row = "flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5";
            const href = `/coordinator/tourism/${c.id}`;
            return {
              id: c.id,
              cells: {
                trip: {
                  v: c.reference,
                  node: enabled ? (
                    <Link href={href} className="font-medium text-brand hover:underline">
                      {c.reference}
                    </Link>
                  ) : (
                    c.reference
                  ),
                },
                status: { v: t(`tourism.status.${c.status}`), node: <TourismStatusPill status={c.status} t={t} /> },
                reasons: { v: c.reasons.map((x) => REASON[x].label).join(", ") },
                age: { v: c.ageDays },
                quiet: { v: c.quietDays },
                due: { v: c.nextActionDue ? formatDateKey(c.nextActionDue) : null, sort: c.nextActionDue },
              },
              card: enabled ? (
                <Link href={href} className="flex min-h-11 items-center gap-2 py-2.5 text-sm hover:bg-muted/50">
                  <span className={row}>{body}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              ) : (
                <div className={cn(row, "py-2.5 text-sm")}>{body}</div>
              ),
            };
          })}
          empty={
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CircleCheck className="size-4 shrink-0 text-hue-mint" aria-hidden />
              Nothing is waiting.
            </p>
          }
        />
        {r.attention.total > r.attention.rows.length ? (
          <p className="text-xs text-muted-foreground">
            The first {r.attention.rows.length} of {nf.format(r.attention.total)}.
          </p>
        ) : null}
      </TourismCard>

      <TourismCard
        icon={ClipboardCheck}
        hue="lavender"
        title="Is everything in place?"
        hint={waiting ? `${plural(waiting, "thing")} to look at. Worked out from the system each time you open this page.` : "Nothing needs attention. Worked out from the system each time you open this page."}
      >
        <ul className="grid gap-x-6 md:grid-cols-2">
          {sorted.map((i) => {
            const look = READY[i.state];
            return (
              <li key={i.key} className="flex items-start gap-3 border-t border-border py-3">
                <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-xl", HUE_TILE[look.hue])}>
                  <look.icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    {i.title}
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", HUE_TILE[look.hue])}>{look.label}</span>
                  </p>
                  <p className="text-muted-foreground">{i.detail}</p>
                </div>
                {i.href ? (
                  <Link href={i.href} aria-label={`Open: ${i.title}`} className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl hover:bg-muted max-md:size-11">
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      </TourismCard>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <TourismCard icon={Plane} hue="teal" title="Open trips by stage" hint="Now">
          {r.now.open ? <BarList items={r.now.byStatus.filter((s) => s.count).map((s) => ({ key: t(`tourism.status.${s.status}`), count: s.count }))} /> : null}
          <Lines>
            <Line label="Without a coordinator" value={nf.format(r.now.noCoordinator)} />
            <Line label="Next step late" value={nf.format(r.now.overdue)} note="Paused trips are not counted" />
            <Line
              label="How long they have been open"
              value={r.now.medianAgeDays === null ? NOT_ENOUGH : plural(r.now.medianAgeDays, "day")}
              note={`Middle value, from ${plural(r.now.open, "trip")}${r.now.oldestAgeDays === null ? "" : `. Oldest: ${plural(r.now.oldestAgeDays, "day")}`}`}
            />
          </Lines>
        </TourismCard>
        <TourismCard icon={Clock} hue="sky" title="Requests" hint="Sent in this period">
          <Lines>
            <Time label="Until we start to review it" d={r.cases.toTriage} what="request" />
            <Time label="Until it has a coordinator" d={r.cases.toCoordinator} what="request" />
            <Line label="Cancelled by the patient" value={nf.format(r.cases.cancelledByPatient)} note="Cancelled in this period" />
            <Line label="Cancelled otherwise" value={nf.format(r.cases.cancelledByOthers)} note="By our team, or because the account was deleted" />
          </Lines>
        </TourismCard>
        <TourismCard icon={Stethoscope} hue="mint" title="Doctors and clinics" hint="Requests sent to them in this period">
          <Lines>
            <Line label="Requests sent" value={nf.format(r.providers.sent)} />
            <Time label="Until their first answer" d={r.providers.answerTime} what="request" />
            <Rate label={`No answer in ${TOURISM_NO_ANSWER_DAYS} days`} r={r.providers.noAnswer} what="requests that had the time to be answered" />
            <Rate label="Sent an option with a price" r={r.providers.offered} what="requests sent" />
            <Line label="Chosen by the patient" value={nf.format(r.providers.chosen)} />
            <Rate label="Chosen and then booked" r={r.providers.booked} what="requests chosen" />
          </Lines>
        </TourismCard>
        <TourismCard icon={Handshake} hue="amber" title="Travel partners" hint="Requests sent to them in this period">
          <Lines>
            <Line label="Requests sent" value={nf.format(r.partners.sent)} />
            <Time label="Until their first answer" d={r.partners.answerTime} what="request" />
            <Rate label={`No answer in ${TOURISM_NO_ANSWER_DAYS} days`} r={r.partners.noAnswer} what="requests that had the time to be answered" />
            <Rate label="Sent a price" r={r.partners.offered} what="requests sent" />
            <Line label="Chosen by the patient" value={nf.format(r.partners.chosen)} />
            <Line label="Marked done" value={nf.format(r.partners.done)} />
            <Line label="Could not do it after all" value={nf.format(r.partners.cannot)} />
          </Lines>
        </TourismCard>
        <TourismCard icon={IndianRupee} hue="peach" title="Coordination fee">
          <Lines>
            <Rate label="Paid after agreeing to it" r={r.fee.paidRate} what="trips where the patient agreed in this period" />
            <Line label="Collected" value={rupees(r.fee.collectedPaise)} note="Paid in this period, GST included" />
            <Line label="Paid back from that" value={rupees(r.fee.refundedPaise)} note={`${plural(r.fee.refundedFees, "refund")}, also those still on the way`} />
            <Line
              label="Kept for each finished trip"
              value={r.fee.keptPerClosedTripPaise === null ? NOT_ENOUGH : rupees(r.fee.keptPerClosedTripPaise)}
              note={`Average of ${plural(r.cases.closed, "trip")} finished in this period, GST included`}
            />
          </Lines>
        </TourismCard>
        <TourismCard icon={CalendarCheck} hue="lavender" title="Bookings and record sharing" hint="In this period">
          <Lines>
            <Line label="Appointments linked to a trip" value={nf.format(r.bookings.appointments)} />
            <Line label="Lab tests linked to a trip" value={nf.format(r.bookings.labs)} />
            <Line label="Of these, cancelled later" value={nf.format(r.bookings.cancelled)} />
            <Line label="Permissions to see records given" value={nf.format(r.sharing.granted)} />
            <Line label="Permissions ended early" value={nf.format(r.sharing.ended)} note="By the patient, or with their account" />
            <Line label="Shared records opened" value={nf.format(r.sharing.opened)} note="Counted once a day for each doctor and record" />
          </Lines>
        </TourismCard>
      </div>

      <TourismCard icon={ShieldCheck} hue="sky" title="What this report does not show">
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground marker:text-hue-sky">
          <li>Averages and percentages from fewer than {TOURISM_MIN_SAMPLE}: one trip would change them too much.</li>
          <li>When the patient was first contacted. Calls and messages outside DoctorX are not recorded, so we show when a coordinator took the trip.</li>
          <li>What coordination costs you in time or money, and how often patients contact support about a trip. Neither is recorded.</li>
          <li>How many people were offered the fee, and payments that failed. Only agreed and paid fees are recorded.</li>
          <li>Blocked attempts to open a record. They are refused, but not counted.</li>
        </ul>
      </TourismCard>
    </>
  );
}

export default function TravelReportPage(props: Props) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
      <Content {...props} />
    </Suspense>
  );
}
