import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BedDouble,
  CalendarPlus,
  ClipboardCheck,
  CloudRain,
  Info,
  Leaf,
  Lock,
  PhoneCall,
  Stethoscope,
  Tent,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  clinicMindCare,
  getOwnedClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { KpiTiles } from "@/components/older-care/kpi-tiles";
import { MIND_OUTCOME_STYLE, hoursLabel } from "@/components/mind/mind-styles";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const DOCTOR_COLUMNS: DataListColumn[] = [
  { id: "doctor", header: "Doctor" },
  { id: "sharing", header: "Sharing", align: "right" },
  { id: "started", header: "Suggested at a visit", align: "right" },
  { id: "high", header: "High check", align: "right" },
  { id: "low", header: "Low days", align: "right" },
  { id: "sleep", header: "Poor sleep", align: "right" },
  { id: "calls", header: "Calls", align: "right" },
  { id: "score", header: "Check score", align: "right" },
  { id: "before", header: "Check score last month", align: "right" },
];

/** Average check score (PHQ-2 + GAD-2, 0 to 12) this month against last month; lower is better. */
function Trend({ now, before }: { now: number | null; before: number | null }) {
  if (now == null)
    return (
      <span className="text-xs text-muted-foreground">
        No checks this month
      </span>
    );
  const diff = before == null ? null : Math.round((now - before) * 10) / 10;
  const better = diff != null && diff < 0;
  const Icon = better ? TrendingDown : TrendingUp;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span className="font-semibold tabular-nums">Check score {now}</span>
      {diff != null && diff !== 0 ? (
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
            better
              ? "bg-hue-mint-soft text-hue-mint"
              : "bg-hue-peach-soft text-hue-peach",
          )}
        >
          <Icon className="size-3" aria-hidden />
          {diff > 0 ? "+" : ""}
          {diff} vs last month
        </span>
      ) : before != null ? (
        <span className="text-muted-foreground">same as last month</span>
      ) : null}
    </span>
  );
}

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/mood-sleep");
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
  const d = await clinicMindCare(prisma, clinic.id);
  const t = d.totals;
  return (
    <div className="flex flex-col gap-5">
      <KpiTiles
        items={[
          {
            icon: Leaf,
            tone: "bg-hue-mint-soft text-hue-mint",
            value: t.using,
            label: `Using Calm mind (${t.sharing} share with their doctors)`,
          },
          {
            icon: ClipboardCheck,
            tone: "bg-hue-lavender-soft text-hue-lavender",
            value: t.checkHigh,
            label: "High check score in the last 4 weeks",
          },
          {
            icon: CloudRain,
            tone: "bg-hue-sky-soft text-hue-sky",
            value: t.lowRun,
            label: "Several low days this week",
          },
          {
            icon: BedDouble,
            tone: "bg-hue-amber-soft text-hue-amber",
            value: t.sleepAvg == null ? "None yet" : hoursLabel(t.sleepAvg),
            label: `Average sleep (${t.poorSleep} sleeping poorly)`,
          },
        ]}
      />
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Figures come only from patients who chose to share Calm mind with their
        doctors. Notes are never shown. The check score adds the two low-mood
        and two worry questions (0 to 12); 3 or more on either pair is high.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="mc-docs"
        >
          <h2
            id="mc-docs"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <Stethoscope className="size-4 text-hue-lavender" aria-hidden />
            By doctor
          </h2>
          {d.perDoctor.length ? (
            <DataList
              listId="clinic-mood-sleep-by-doctor"
              label="By doctor"
              columns={DOCTOR_COLUMNS}
              cardsClassName="flex flex-col divide-y divide-border"
              rows={d.perDoctor.map((p) => ({
                id: p.doctor,
                cells: {
                  doctor: { v: p.doctor },
                  sharing: { v: p.sharing },
                  started: { v: p.started },
                  high: { v: p.checkHigh },
                  low: { v: p.lowRun },
                  sleep: { v: p.poorSleep },
                  calls: { v: p.calls },
                  score: { v: p.checkAvgMonth },
                  before: { v: p.checkAvgLastMonth },
                },
                card: (
                  <div className="flex flex-col gap-2 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 font-semibold">{p.doctor}</span>
                      <span className="rounded-full bg-hue-mint-soft px-2 py-0.5 text-xs font-medium text-hue-mint">
                        {p.sharing} sharing
                      </span>
                      {p.started ? (
                        <span className="rounded-full bg-hue-teal-soft px-2 py-0.5 text-xs font-medium text-hue-teal">
                          {p.started} suggested at a visit
                        </span>
                      ) : null}
                      {p.checkHigh ? (
                        <span className="rounded-full bg-hue-lavender-soft px-2 py-0.5 text-xs font-medium text-hue-lavender">
                          {p.checkHigh} high check
                        </span>
                      ) : null}
                      {p.lowRun ? (
                        <span className="rounded-full bg-hue-sky-soft px-2 py-0.5 text-xs font-medium text-hue-sky">
                          {p.lowRun} low days
                        </span>
                      ) : null}
                      {p.poorSleep ? (
                        <span className="rounded-full bg-hue-amber-soft px-2 py-0.5 text-xs font-medium text-hue-amber">
                          {p.poorSleep} poor sleep
                        </span>
                      ) : null}
                      <span className="rounded-full bg-hue-peach-soft px-2 py-0.5 text-xs font-medium text-hue-peach">
                        {p.calls} call{p.calls === 1 ? "" : "s"}
                      </span>
                    </div>
                    <Trend now={p.checkAvgMonth} before={p.checkAvgLastMonth} />
                  </div>
                ),
              }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Nobody is using Calm mind yet.
            </p>
          )}
        </section>
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="mc-calls"
        >
          <h2
            id="mc-calls"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <PhoneCall className="size-4 text-hue-sky" aria-hidden />
            How calls went in {d.monthLabel}
          </h2>
          <ul className="flex flex-col gap-2">
            {d.byOutcome.map((o) => {
              const S = MIND_OUTCOME_STYLE[o.key];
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
            <span className="text-muted-foreground">Across the clinic:</span>
            <Trend now={t.checkAvgMonth} before={t.checkAvgLastMonth} />
          </p>
        </section>
      </div>
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Patients with a very hard day see the free Tele-MANAS helpline (14416)
        in the app.
      </p>
      <section
        className="uv-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4"
        aria-labelledby="mc-camp"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-peach-soft text-hue-peach">
          <Tent className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="mc-camp" className="text-base font-semibold">
            Run a mind and sleep wellbeing camp
          </h2>
          <p className="text-sm text-muted-foreground">
            A ready-made camp: &ldquo;{d.camp.summary}&rdquo;. Pick the date,
            branch and seats, then publish. Patients book online and get
            reminders.
          </p>
        </div>
        <Link
          href="/clinic/events?template=mind"
          className="uv-btn-primary inline-flex h-10 shrink-0 items-center gap-2 px-4 text-sm"
        >
          <CalendarPlus className="size-4" aria-hidden />
          Use the template
        </Link>
      </section>
    </div>
  );
}

/** Plan P2: Calm mind across the clinic. */
export default function ClinicMoodSleepPage() {
  return (
    <>
      <PageHeader
        title="Mind and sleep care"
        description="Patients of your clinic's doctors who use Calm mind and share it with their doctors: high check scores, low days and sleep for each doctor, check score trends, how follow-up calls went, and a ready-made wellbeing camp."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
