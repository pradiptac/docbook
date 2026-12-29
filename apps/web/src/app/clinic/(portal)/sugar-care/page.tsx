import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarPlus,
  Droplet,
  HeartPulse,
  Info,
  PhoneCall,
  Stethoscope,
  Tent,
  TestTube,
  TrendingDown,
  Users,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  clinicSugarCare,
  getOwnedClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { KpiTiles } from "@/components/older-care/kpi-tiles";
import { SUGAR_OUTCOME_STYLE } from "@/components/sugar/sugar-styles";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const DOCTOR_COLUMNS: DataListColumn[] = [
  { id: "doctor", header: "Doctor" },
  { id: "active", header: "Using", align: "right" },
  { id: "started", header: "Started at a visit", align: "right" },
  { id: "lows", header: "With lows", align: "right" },
  { id: "due", header: "HbA1c due", align: "right" },
  { id: "calls", header: "Calls", align: "right" },
  { id: "sugar", header: "Sugar in range (%)", align: "right" },
  { id: "bp", header: "BP in range (%)", align: "right" },
  { id: "a1c", header: "HbA1c average (%)", align: "right" },
];

const rate = (p: number | null, n: number) =>
  p == null ? "None yet" : `${p}%${n ? ` of ${n}` : ""}`;

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", tone)}>
      {children}
    </span>
  );
}

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/sugar-care");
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
  const d = await clinicSugarCare(prisma, clinic.id);
  const t = d.totals;
  return (
    <div className="flex flex-col gap-5">
      <KpiTiles
        items={[
          {
            icon: Droplet,
            tone: "bg-hue-rose-soft text-hue-rose",
            value: t.active,
            label: `Using Steady sugar (${t.diabetes} diabetes, ${t.bp} BP)`,
          },
          {
            icon: TrendingDown,
            tone: "bg-hue-mint-soft text-hue-mint",
            value: rate(t.sugarControlled, t.sugarJudged),
            label: "Sugar mostly in range",
          },
          {
            icon: HeartPulse,
            tone: "bg-hue-sky-soft text-hue-sky",
            value: rate(t.bpControlled, t.bpJudged),
            label: "BP mostly in range",
          },
          {
            icon: TestTube,
            tone: "bg-hue-amber-soft text-hue-amber",
            value: t.a1cDue,
            label: `HbA1c due${t.a1cAvg != null ? ` (average ${t.a1cAvg}%)` : ""}`,
          },
        ]}
      />
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Mostly in range means {d.controlledPct}% or more of readings in the last
        14 days sit within the patient&apos;s targets, with at least 3 readings.
        HbA1c is due 3 months after the last test; the average uses tests from
        the last 6 months.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="scc-docs"
        >
          <h2
            id="scc-docs"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <Stethoscope className="size-4 text-hue-lavender" aria-hidden />
            By doctor
          </h2>
          {d.perDoctor.length ? (
            <DataList
              listId="clinic-sugar-by-doctor"
              label="By doctor"
              columns={DOCTOR_COLUMNS}
              cardsClassName="flex flex-col divide-y divide-border"
              rows={d.perDoctor.map((p) => ({
                id: p.doctor,
                cells: {
                  doctor: { v: p.doctor },
                  active: { v: p.active },
                  started: { v: p.started },
                  lows: { v: p.lows },
                  due: { v: p.a1cDue },
                  calls: { v: p.calls },
                  sugar: { v: p.sugarControlled },
                  bp: { v: p.bpControlled },
                  a1c: { v: p.a1cAvg },
                },
                card: (
                  <div className="flex flex-col gap-2 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 font-semibold">{p.doctor}</span>
                      <Chip tone="bg-hue-rose-soft text-hue-rose">{p.active} using</Chip>
                      {p.started ? <Chip tone="bg-hue-teal-soft text-hue-teal">{p.started} started at a visit</Chip> : null}
                      {p.lows ? <Chip tone="bg-hue-sky-soft text-hue-sky">{p.lows} with lows</Chip> : null}
                      {p.a1cDue ? <Chip tone="bg-hue-amber-soft text-hue-amber">{p.a1cDue} HbA1c due</Chip> : null}
                      <Chip tone="bg-hue-peach-soft text-hue-peach">
                        {p.calls} call{p.calls === 1 ? "" : "s"}
                      </Chip>
                    </div>
                    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      <span className="inline-flex items-center gap-1.5">
                        <Droplet className="size-3.5 text-hue-rose" aria-hidden />
                        Sugar in range <span className="font-semibold tabular-nums">{rate(p.sugarControlled, p.sugarJudged)}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <HeartPulse className="size-3.5 text-hue-sky" aria-hidden />
                        BP in range <span className="font-semibold tabular-nums">{rate(p.bpControlled, p.bpJudged)}</span>
                      </span>
                      {p.a1cAvg != null ? (
                        <span className="inline-flex items-center gap-1.5">
                          <TestTube className="size-3.5 text-hue-amber" aria-hidden />
                          HbA1c average <span className="font-semibold tabular-nums">{p.a1cAvg}%</span>
                        </span>
                      ) : null}
                    </p>
                  </div>
                ),
              }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Nobody is using Steady sugar yet.
            </p>
          )}
        </section>
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="scc-calls"
        >
          <h2
            id="scc-calls"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <PhoneCall className="size-4 text-hue-sky" aria-hidden />
            How calls went in {d.monthLabel}
          </h2>
          <ul className="flex flex-col gap-2">
            {d.byOutcome.map((o) => {
              const S = SUGAR_OUTCOME_STYLE[o.key];
              const pct = t.callsMonth
                ? Math.round((o.count / t.callsMonth) * 100)
                : 0;
              return (
                <li key={o.key} className="flex items-center gap-3 text-sm">
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-lg",
                      S.tone,
                    )}
                  >
                    <S.icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">{o.label}</span>
                  <span className="hidden h-2 w-24 overflow-hidden rounded-full bg-muted sm:block">
                    <span
                      className={cn("block h-full rounded-full", S.bar)}
                      style={{ width: `${pct}%` }}
                    />
                  </span>
                  <span className="w-8 text-right tabular-nums">{o.count}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm">
            <Users className="size-4 text-hue-teal" aria-hidden />
            <span className="text-muted-foreground">
              {t.needHelp} may need a call, {t.lows} had a low sugar in the last
              2 weeks, {t.started} started at a visit
            </span>
          </p>
        </section>
      </div>
      <section
        className="uv-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4"
        aria-labelledby="scc-camp"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-peach-soft text-hue-peach">
          <Tent className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="scc-camp" className="text-base font-semibold">
            Run a sugar and BP check camp
          </h2>
          <p className="text-sm text-muted-foreground">
            A ready-made camp: &ldquo;{d.camp.summary}&rdquo;. Pick the date,
            branch and seats, then publish. Patients book online and get
            reminders.
          </p>
        </div>
        <Link
          href="/clinic/events?template=sugar"
          className="uv-btn-primary inline-flex h-10 shrink-0 items-center gap-2 px-4 text-sm"
        >
          <CalendarPlus className="size-4" aria-hidden />
          Use the template
        </Link>
      </section>
    </div>
  );
}

/** Plan Q2: Steady sugar across the clinic. */
export default function ClinicSugarCarePage() {
  return (
    <>
      <PageHeader
        title="Sugar and BP care"
        description="Patients of your clinic's doctors who use Steady sugar: sugar and BP control for each doctor, lows, overdue HbA1c tests, how follow-up calls went, and a ready-made diabetes camp."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
