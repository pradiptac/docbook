import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Gauge,
  Info,
  LifeBuoy,
  PhoneCall,
  Stethoscope,
  Tent,
  Wind,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  clinicBreatheCare,
  getOwnedClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { KpiTiles } from "@/components/older-care/kpi-tiles";
import { BREATHE_OUTCOME_STYLE } from "@/components/breathe/breathe-styles";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const DOCTOR_COLUMNS: DataListColumn[] = [
  { id: "doctor", header: "Doctor" },
  { id: "active", header: "With a plan", align: "right" },
  { id: "started", header: "Made at a visit", align: "right" },
  { id: "help", header: "May need a call", align: "right" },
  { id: "due", header: "Review due", align: "right" },
  { id: "calls", header: "Calls", align: "right" },
  { id: "well", header: "Well controlled", align: "right" },
  { id: "partly", header: "Partly controlled", align: "right" },
  { id: "poor", header: "Not well controlled", align: "right" },
];

/** One stacked bar: well, partly and not well controlled. */
function ControlBar({
  well,
  partly,
  poor,
}: {
  well: number;
  partly: number;
  poor: number;
}) {
  const total = well + partly + poor;
  if (!total)
    return (
      <p className="text-xs text-muted-foreground">No monthly checks yet</p>
    );
  const parts = [
    { n: well, tone: "bg-hue-mint", label: "well" },
    { n: partly, tone: "bg-hue-amber", label: "partly" },
    { n: poor, tone: "bg-hue-rose", label: "not well" },
  ];
  return (
    <div className="flex flex-col gap-1">
      <span
        className="flex h-2.5 overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={`${well} well, ${partly} partly and ${poor} not well controlled`}
      >
        {parts.map((p) =>
          p.n ? (
            <span
              key={p.label}
              className={p.tone}
              style={{ width: `${(p.n / total) * 100}%` }}
            />
          ) : null,
        )}
      </span>
      <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
        {parts.map((p) => (
          <span key={p.label} className="inline-flex items-center gap-1">
            <span className={cn("size-2 rounded-full", p.tone)} />
            {p.n} {p.label}
          </span>
        ))}
      </span>
    </div>
  );
}

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/breathing");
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
  const d = await clinicBreatheCare(prisma, clinic.id);
  const t = d.totals;
  return (
    <div className="flex flex-col gap-5">
      <KpiTiles
        items={[
          {
            icon: Wind,
            tone: "bg-hue-sky-soft text-hue-sky",
            value: t.active,
            label: `With a breathing plan (${t.asthma} asthma, ${t.copd} COPD)`,
          },
          {
            icon: CheckCircle2,
            tone: "bg-hue-mint-soft text-hue-mint",
            value: t.wellRate == null ? "None yet" : `${t.wellRate}%`,
            label:
              t.wellRate == null
                ? "Well controlled"
                : `Well controlled (${t.well} of ${t.checked} checked)`,
          },
          {
            icon: LifeBuoy,
            tone: "bg-hue-rose-soft text-hue-rose",
            value: t.needHelp,
            label: `May need a call (${t.redWeek} red day${t.redWeek === 1 ? "" : "s"} this week)`,
          },
          {
            icon: CalendarClock,
            tone: "bg-hue-amber-soft text-hue-amber",
            value: t.reviewDue,
            label: "Plans due for a doctor's review",
          },
        ]}
      />
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Control comes from each patient&apos;s latest monthly check, the four
        standard asthma questions. A plan is due for review 6 months after it
        was made or last reviewed.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="bc-docs"
        >
          <h2
            id="bc-docs"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <Stethoscope className="size-4 text-hue-lavender" aria-hidden />
            By doctor
          </h2>
          {d.perDoctor.length ? (
            <DataList
              listId="clinic-breathing-by-doctor"
              label="By doctor"
              columns={DOCTOR_COLUMNS}
              cardsClassName="flex flex-col divide-y divide-border"
              rows={d.perDoctor.map((p) => ({
                id: p.doctor,
                cells: {
                  doctor: { v: p.doctor },
                  active: { v: p.active },
                  started: { v: p.started },
                  help: { v: p.needHelp },
                  due: { v: p.reviewDue },
                  calls: { v: p.calls },
                  well: { v: p.well },
                  partly: { v: p.partly },
                  poor: { v: p.poor },
                },
                card: (
                  <div className="flex flex-col gap-2 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 font-semibold">{p.doctor}</span>
                      <span className="rounded-full bg-hue-sky-soft px-2 py-0.5 text-xs font-medium text-hue-sky">
                        {p.active} with a plan
                      </span>
                      {p.started ? (
                        <span className="rounded-full bg-hue-lavender-soft px-2 py-0.5 text-xs font-medium text-hue-lavender">
                          {p.started} made at a visit
                        </span>
                      ) : null}
                      {p.needHelp ? (
                        <span className="rounded-full bg-hue-rose-soft px-2 py-0.5 text-xs font-medium text-hue-rose">
                          {p.needHelp} may need a call
                        </span>
                      ) : null}
                      {p.reviewDue ? (
                        <span className="rounded-full bg-hue-amber-soft px-2 py-0.5 text-xs font-medium text-hue-amber">
                          {p.reviewDue} review due
                        </span>
                      ) : null}
                      <span className="rounded-full bg-hue-teal-soft px-2 py-0.5 text-xs font-medium text-hue-teal">
                        {p.calls} call{p.calls === 1 ? "" : "s"}
                      </span>
                    </div>
                    <ControlBar well={p.well} partly={p.partly} poor={p.poor} />
                  </div>
                ),
              }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Nobody is using a breathing plan yet.
            </p>
          )}
        </section>
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="bc-calls"
        >
          <h2
            id="bc-calls"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <PhoneCall className="size-4 text-hue-sky" aria-hidden />
            How calls went in {d.monthLabel}
          </h2>
          <ul className="flex flex-col gap-2">
            {d.byOutcome.map((o) => {
              const S = BREATHE_OUTCOME_STYLE[o.key];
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
          <p className="mt-auto flex items-center gap-2 border-t border-border pt-3 text-sm">
            <Gauge className="size-4 text-hue-teal" aria-hidden />
            <span className="text-muted-foreground">Across the clinic:</span>
          </p>
          <ControlBar well={t.well} partly={t.partly} poor={t.poor} />
        </section>
      </div>
      <section
        className="uv-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4"
        aria-labelledby="bc-camp"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-peach-soft text-hue-peach">
          <Tent className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="bc-camp" className="text-base font-semibold">
            Run a breathing check camp
          </h2>
          <p className="text-sm text-muted-foreground">
            A ready-made camp: &ldquo;{d.camp.summary}&rdquo;. Pick the date,
            branch and seats, then publish. Patients book online and get
            reminders.
          </p>
        </div>
        <Link
          href="/clinic/events?template=breathe"
          className="uv-btn-primary inline-flex h-10 shrink-0 items-center gap-2 px-4 text-sm"
        >
          <CalendarPlus className="size-4" aria-hidden />
          Use the template
        </Link>
      </section>
    </div>
  );
}

/** Plan O2: breathing care across the clinic. */
export default function ClinicBreathingPage() {
  return (
    <>
      <PageHeader
        title="Breathing care"
        description="Patients of your clinic's doctors who use a breathing plan for asthma or COPD: how well controlled they are for each doctor, red days, plans due for review, how follow-up calls went, and a ready-made breathing camp."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
