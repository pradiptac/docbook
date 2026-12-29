import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  CheckCircle2,
  Footprints,
  Gauge,
  HandHeart,
  PhoneCall,
  Stethoscope,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  clinicOlderCare,
  getOwnedClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { KpiTiles } from "@/components/older-care/kpi-tiles";
import { FlagChips } from "@/components/older-care/doctor-older-care";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const DOCTOR_COLUMNS: DataListColumn[] = [
  { id: "doctor", header: "Doctor" },
  { id: "tracked", header: "Followed", align: "right" },
  { id: "flagged", header: "To look at", align: "right" },
  { id: "calls", header: "Calls", align: "right" },
];

const FLAGGED_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Patient" },
  { id: "doctor", header: "Doctor" },
  { id: "flags", header: "To look at" },
  { id: "called", header: "Last call" },
  { id: "outcome", header: "How it went" },
];

const BAR: Record<string, string> = {
  fine: "bg-hue-mint",
  needs_visit: "bg-hue-amber",
  booked: "bg-hue-sky",
  no_answer: "bg-hue-rose",
  message: "bg-hue-lavender",
};

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/older-patients");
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
  const d = await clinicOlderCare(prisma, clinic.id);
  return (
    <div className="flex flex-col gap-5">
      <KpiTiles
        items={[
          {
            icon: HandHeart,
            tone: "bg-hue-mint-soft text-hue-mint",
            value: d.counts.tracked,
            label: `Older patients followed (${d.counts.usingCheckin} use the daily check-in)`,
          },
          {
            icon: Footprints,
            tone: "bg-hue-peach-soft text-hue-peach",
            value: d.counts.fallsMonth,
            label: `Falls noted in ${d.monthLabel}`,
          },
          {
            icon: Gauge,
            tone: "bg-hue-amber-soft text-hue-amber",
            value: d.counts.highRisk,
            label: "Higher fall-risk score",
          },
          {
            icon: PhoneCall,
            tone: "bg-hue-sky-soft text-hue-sky",
            value: d.counts.callsMonth,
            label: `Calls noted in ${d.monthLabel}`,
          },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="oc-calls"
        >
          <h2
            id="oc-calls"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <PhoneCall className="size-4 text-hue-sky" aria-hidden />
            How calls went in {d.monthLabel}
          </h2>
          <ul className="flex flex-col gap-2">
            {d.byOutcome.map((o) => {
              const pct = d.counts.callsMonth
                ? Math.round((o.count / d.counts.callsMonth) * 100)
                : 0;
              return (
                <li key={o.key} className="flex items-center gap-3 text-sm">
                  <span className="w-48 shrink-0">{o.label}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <span
                      className={`block h-full rounded-full ${BAR[o.key]}`}
                      style={{ width: `${pct}%` }}
                    />
                  </span>
                  <span className="w-8 text-right tabular-nums">{o.count}</span>
                </li>
              );
            })}
          </ul>
        </section>
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="oc-docs"
        >
          <h2
            id="oc-docs"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <Stethoscope className="size-4 text-hue-lavender" aria-hidden />
            By doctor
          </h2>
          {d.perDoctor.length ? (
            <DataList
              listId="clinic-older-by-doctor"
              label="By doctor"
              columns={DOCTOR_COLUMNS}
              rows={d.perDoctor.map((p) => ({
                id: p.doctor,
                cells: {
                  doctor: { v: p.doctor },
                  tracked: { v: p.tracked },
                  flagged: {
                    v: p.flagged,
                    node: p.flagged ? (
                      <span className="rounded-full bg-hue-amber-soft px-2 py-0.5 font-semibold text-hue-amber">{p.flagged}</span>
                    ) : undefined,
                  },
                  calls: { v: p.calls },
                },
              }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              No older patients followed yet.
            </p>
          )}
        </section>
      </div>
      <section className="flex flex-col gap-3" aria-labelledby="oc-look">
        <h2 id="oc-look" className="text-lg font-semibold">
          May need a call ({d.flagged.length})
        </h2>
        {d.flagged.length ? (
          <DataList
            listId="clinic-older-flagged"
            label="May need a call"
            columns={FLAGGED_COLUMNS}
            cardsClassName="flex flex-col gap-2"
            rows={d.flagged.map((r) => ({
              id: r.patientUserId,
              cells: {
                name: { v: r.name },
                doctor: { v: r.doctor },
                flags: { v: r.flags.map((f) => f.text).join("; "), node: <FlagChips flags={r.flags} /> },
                called: { v: r.lastCall?.dayLabel, sort: r.lastCall?.dayLabel.split("/").reverse().join("") },
                outcome: { v: r.lastCall?.outcomeLabel ?? "Not called yet" },
              },
              card: (
                <div className="uv-panel flex flex-col gap-1.5 p-3 sm:flex-row sm:items-center sm:gap-4">
                  <div className="min-w-44">
                    <p className="text-sm font-semibold">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{r.doctor}</p>
                  </div>
                  <div className="flex-1">
                    <FlagChips flags={r.flags} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {r.lastCall ? `Last call ${r.lastCall.dayLabel}: ${r.lastCall.outcomeLabel}` : "Not called yet"}
                  </p>
                </div>
              ),
            }))}
          />
        ) : (
          <p className="flex items-center gap-2 rounded-xl bg-hue-mint-soft px-4 py-3 text-sm font-medium text-hue-mint">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden />
            Nobody needs a call right now.
          </p>
        )}
      </section>
    </div>
  );
}

/** Plan M3: older patients across the clinic. */
export default function ClinicOlderPatientsPage() {
  return (
    <>
      <PageHeader
        title="Older patients"
        description="Patients of your clinic's doctors who use the daily check-in or the falls tools: falls this month, higher fall-risk scores, who may need a call and how calls went."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
