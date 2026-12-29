import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  CigaretteOff,
  Info,
  LifeBuoy,
  PhoneCall,
  Stethoscope,
  Tent,
  TrendingUp,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  clinicQuitCare,
  getOwnedClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { KpiTiles } from "@/components/older-care/kpi-tiles";
import { QUIT_OUTCOME_STYLE } from "@/components/quit/quit-styles";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const DOCTOR_COLUMNS: DataListColumn[] = [
  { id: "doctor", header: "Doctor" },
  { id: "trying", header: "Trying", align: "right" },
  { id: "started", header: "Started at a visit", align: "right" },
  { id: "help", header: "Need help", align: "right" },
  { id: "calls", header: "Calls", align: "right" },
  { id: "rate30", header: "Quit at 30 days (%)", align: "right" },
  { id: "rate90", header: "Quit at 90 days (%)", align: "right" },
];

const rateValue = (rate: number | null) =>
  rate == null ? "None yet" : `${rate}%`;
const rateLabel = (days: number, quit: number, of: number) =>
  of ? `Quit at ${days} days (${quit} of ${of})` : `Quit at ${days} days`;

function RateBar({
  label,
  rate,
  tone,
}: {
  label: string;
  rate: number | null;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-24 shrink-0 text-muted-foreground">{label}</span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <span
          className={cn("block h-full rounded-full", tone)}
          style={{ width: `${rate ?? 0}%` }}
        />
      </span>
      <span className="w-12 text-right font-medium tabular-nums">
        {rate == null ? "–" : `${rate}%`}
      </span>
    </div>
  );
}

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/quit-support");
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
  const d = await clinicQuitCare(prisma, clinic.id);
  const t = d.totals;
  return (
    <div className="flex flex-col gap-5">
      <KpiTiles
        items={[
          {
            icon: CigaretteOff,
            tone: "bg-hue-mint-soft text-hue-mint",
            value: t.trying,
            label: `Trying to quit (${t.started} started by a doctor)`,
          },
          {
            icon: LifeBuoy,
            tone: "bg-hue-amber-soft text-hue-amber",
            value: t.needHelp,
            label: "Slipped, back to using or not ticking",
          },
          {
            icon: TrendingUp,
            tone: "bg-hue-sky-soft text-hue-sky",
            value: rateValue(t.rate30),
            label: rateLabel(30, t.quit30, t.eligible30),
          },
          {
            icon: CheckCircle2,
            tone: "bg-hue-teal-soft text-hue-teal",
            value: rateValue(t.rate90),
            label: rateLabel(90, t.quit90, t.eligible90),
          },
        ]}
      />
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Quit at 30 or 90 days counts people whose quit date is at least that
        long ago, whose plan is still on and who had no slip and didn&apos;t go
        back to using in the last 7 days.
      </p>
      {t.stay6.asked || t.stay12.asked ? (
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="qc-stay"
        >
          <h2
            id="qc-stay"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <CalendarCheck className="size-4 text-hue-mint" aria-hidden />
            Still tobacco-free, in their own words
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              { label: "At 6 months", s: t.stay6, tone: "bg-hue-mint" },
              { label: "At 1 year", s: t.stay12, tone: "bg-hue-teal" },
            ].map(({ label, s, tone }) => (
              <div
                key={label}
                className="flex items-center gap-3 rounded-xl bg-muted/40 px-3 py-2.5"
              >
                <span className={`size-2.5 shrink-0 rounded-full ${tone}`} />
                <p className="text-sm">
                  <span className="font-semibold tabular-nums">
                    {s.free} of {s.asked}
                  </span>{" "}
                  <span className="text-muted-foreground">
                    {label.toLowerCase()} said they are still tobacco-free
                  </span>
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="qc-docs"
        >
          <h2
            id="qc-docs"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <Stethoscope className="size-4 text-hue-lavender" aria-hidden />
            By doctor
          </h2>
          {d.perDoctor.length ? (
            <DataList
              listId="clinic-quit-by-doctor"
              label="By doctor"
              columns={DOCTOR_COLUMNS}
              cardsClassName="flex flex-col divide-y divide-border"
              rows={d.perDoctor.map((p) => ({
                id: p.doctor,
                cells: {
                  doctor: { v: p.doctor },
                  trying: { v: p.trying },
                  started: { v: p.started },
                  help: { v: p.needHelp },
                  calls: { v: p.calls },
                  rate30: { v: p.rate30 },
                  rate90: { v: p.rate90 },
                },
                card: (
                  <div className="flex flex-col gap-2 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 font-semibold">{p.doctor}</span>
                      <span className="rounded-full bg-hue-mint-soft px-2 py-0.5 text-xs font-medium text-hue-mint">
                        {p.trying} trying
                      </span>
                      {p.started ? (
                        <span className="rounded-full bg-hue-lavender-soft px-2 py-0.5 text-xs font-medium text-hue-lavender">
                          {p.started} started at a visit
                        </span>
                      ) : null}
                      {p.needHelp ? (
                        <span className="rounded-full bg-hue-amber-soft px-2 py-0.5 text-xs font-medium text-hue-amber">
                          {p.needHelp} need help
                        </span>
                      ) : null}
                      <span className="rounded-full bg-hue-sky-soft px-2 py-0.5 text-xs font-medium text-hue-sky">
                        {p.calls} call{p.calls === 1 ? "" : "s"}
                      </span>
                    </div>
                    <RateBar label="30 days" rate={p.rate30} tone="bg-hue-sky" />
                    <RateBar label="90 days" rate={p.rate90} tone="bg-hue-teal" />
                  </div>
                ),
              }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Nobody is using a quit plan yet.
            </p>
          )}
        </section>
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="qc-calls"
        >
          <h2
            id="qc-calls"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <PhoneCall className="size-4 text-hue-sky" aria-hidden />
            How calls went in {d.monthLabel}
          </h2>
          <ul className="flex flex-col gap-2">
            {d.byOutcome.map((o) => {
              const S = QUIT_OUTCOME_STYLE[o.key];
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
        </section>
      </div>
      <section
        className="uv-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4"
        aria-labelledby="qc-camp"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-peach-soft text-hue-peach">
          <Tent className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="qc-camp" className="text-base font-semibold">
            Run a quit tobacco camp
          </h2>
          <p className="text-sm text-muted-foreground">
            A ready-made camp: &ldquo;{d.camp.summary}&rdquo;. Pick the date,
            branch and seats, then publish. Patients book online and get
            reminders.
          </p>
        </div>
        <Link
          href="/clinic/events?template=quit"
          className="uv-btn-primary inline-flex h-10 shrink-0 items-center gap-2 px-4 text-sm"
        >
          <CalendarPlus className="size-4" aria-hidden />
          Use the template
        </Link>
      </section>
    </div>
  );
}

/** Plan N2: quitting tobacco across the clinic. */
export default function ClinicQuitSupportPage() {
  return (
    <>
      <PageHeader
        title="Quit tobacco"
        description="Patients of your clinic's doctors who have a quit plan: quit rates at 30 and 90 days for each doctor, how follow-up calls went, and a ready-made quit tobacco camp."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
