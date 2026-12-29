import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  Bone,
  CalendarClock,
  CalendarPlus,
  Dumbbell,
  Gauge,
  Info,
  PhoneCall,
  Stethoscope,
  Tent,
  Users,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  clinicJointCare,
  getOwnedClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { KpiTiles } from "@/components/older-care/kpi-tiles";
import { JC_BAND, JOINT_OUTCOME_STYLE } from "@/components/joints/joint-styles";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const DOCTOR_COLUMNS: DataListColumn[] = [
  { id: "doctor", header: "Doctor" },
  { id: "active", header: "Using", align: "right" },
  { id: "started", header: "Started at a visit", align: "right" },
  { id: "warning", header: "Warning signs", align: "right" },
  { id: "rising", header: "Pain going up", align: "right" },
  { id: "due", header: "Review due", align: "right" },
  { id: "calls", header: "Calls", align: "right" },
  { id: "pain", header: "Average pain (of 10)", align: "right" },
  { id: "exercise", header: "Exercise days (of 7)", align: "right" },
];

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        tone,
      )}
    >
      {children}
    </span>
  );
}

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/joint-care");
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
  const d = await clinicJointCare(prisma, clinic.id);
  const t = d.totals;
  const tb = t.avgBand ? JC_BAND[t.avgBand] : null;
  return (
    <div className="flex flex-col gap-5">
      <KpiTiles
        items={[
          {
            icon: Bone,
            tone: "bg-hue-teal-soft text-hue-teal",
            value: t.active,
            label: `Using Easy joints (${t.started} started at a visit)`,
          },
          {
            icon: tb ? tb.icon : Gauge,
            tone: tb ? tb.tone : "bg-hue-sky-soft text-hue-sky",
            value: t.avgPain == null ? "None yet" : `${t.avgPain}/10`,
            label: `Average pain this week (of ${t.judged})`,
          },
          {
            icon: AlertTriangle,
            tone: "bg-hue-rose-soft text-hue-rose",
            value: t.warning,
            label: `Warning sign in 2 weeks (${t.rising} pain going up)`,
          },
          {
            icon: CalendarClock,
            tone: "bg-hue-amber-soft text-hue-amber",
            value: t.reviewDue,
            label: "Review due",
          },
        ]}
      />
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Pain is each patient&apos;s own 0 to 10 score, averaged over the last 7
        days. Pain going up means the weekly average rose by 2 or more, or 3
        hard days out of the last 4 noted. Exercise days are out of the last 7.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="jcc-docs"
        >
          <h2
            id="jcc-docs"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <Stethoscope className="size-4 text-hue-lavender" aria-hidden />
            By doctor
          </h2>
          {d.perDoctor.length ? (
            <DataList
              listId="clinic-joint-care-by-doctor"
              label="By doctor"
              columns={DOCTOR_COLUMNS}
              cardsClassName="flex flex-col divide-y divide-border"
              rows={d.perDoctor.map((p) => {
                const b = p.avgBand ? JC_BAND[p.avgBand] : null;
                return {
                  id: p.doctor,
                  cells: {
                    doctor: { v: p.doctor },
                    active: { v: p.active },
                    started: { v: p.started },
                    warning: { v: p.warning },
                    rising: { v: p.rising },
                    due: { v: p.reviewDue },
                    calls: { v: p.calls },
                    pain: { v: p.avgPain },
                    exercise: { v: p.exerciseAvg },
                  },
                  card: (
                    <div className="flex flex-col gap-2 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 font-semibold">{p.doctor}</span>
                        <Chip tone="bg-hue-teal-soft text-hue-teal">{p.active} using</Chip>
                        {p.started ? <Chip tone="bg-hue-lavender-soft text-hue-lavender">{p.started} started at a visit</Chip> : null}
                        {p.warning ? (
                          <Chip tone="bg-hue-rose-soft text-hue-rose">
                            {p.warning} warning sign{p.warning === 1 ? "" : "s"}
                          </Chip>
                        ) : null}
                        {p.rising ? <Chip tone="bg-hue-amber-soft text-hue-amber">{p.rising} pain going up</Chip> : null}
                        {p.reviewDue ? <Chip tone="bg-hue-amber-soft text-hue-amber">{p.reviewDue} review due</Chip> : null}
                        <Chip tone="bg-hue-peach-soft text-hue-peach">
                          {p.calls} call{p.calls === 1 ? "" : "s"}
                        </Chip>
                      </div>
                      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                        <span className="inline-flex items-center gap-1.5">
                          {b ? (
                            <b.icon className={cn("size-3.5", b.tone.split(" ")[1])} aria-hidden />
                          ) : (
                            <Gauge className="size-3.5 text-muted-foreground" aria-hidden />
                          )}
                          Average pain{" "}
                          <span className="font-semibold tabular-nums">
                            {p.avgPain == null ? "None yet" : `${p.avgPain}/10 · ${b?.label ?? ""}`}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Dumbbell className="size-3.5 text-hue-peach" aria-hidden />
                          Exercise days{" "}
                          <span className="font-semibold tabular-nums">
                            {p.exerciseAvg == null ? "None yet" : `${p.exerciseAvg}/7 on average`}
                          </span>
                        </span>
                      </p>
                    </div>
                  ),
                };
              })}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Nobody is using Easy joints yet.
            </p>
          )}
        </section>
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="jcc-calls"
        >
          <h2
            id="jcc-calls"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <PhoneCall className="size-4 text-hue-sky" aria-hidden />
            How calls went in {d.monthLabel}
          </h2>
          <ul className="flex flex-col gap-2" data-testid="jcc-calls">
            {d.byOutcome.map((o) => {
              const S = JOINT_OUTCOME_STYLE[o.key];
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
              {t.needHelp} may need a call, {t.steady} steady,{" "}
              {t.exerciseAvg == null
                ? "no exercise days yet"
                : `${t.exerciseAvg} exercise days a week on average`}
            </span>
          </p>
        </section>
      </div>
      <section
        className="uv-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4"
        aria-labelledby="jcc-camp"
        data-testid="jcc-camp"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-peach-soft text-hue-peach">
          <Tent className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="jcc-camp" className="text-base font-semibold">
            Run a joint and back care camp
          </h2>
          <p className="text-sm text-muted-foreground">
            A ready-made camp: &ldquo;{d.camp.summary}&rdquo;. Pick the date,
            branch and seats, then publish. Patients book online and get
            reminders.
          </p>
        </div>
        <Link
          href="/clinic/events?template=joints"
          className="uv-btn-primary inline-flex h-10 shrink-0 items-center gap-2 px-4 text-sm whitespace-nowrap"
        >
          <CalendarPlus className="size-4" aria-hidden />
          Use the template
        </Link>
      </section>
    </div>
  );
}

/** Plan R2: Easy joints across the clinic. */
export default function ClinicJointCarePage() {
  return (
    <>
      <PageHeader
        title="Joint and back care"
        description="Patients of your clinic's doctors who use Easy joints: average pain and exercise days for each doctor, warning signs, reviews due, how follow-up calls went, and a ready-made joint and back care camp."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
