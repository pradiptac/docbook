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
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-1 font-medium">Doctor</th>
                  <th className="py-1 text-right font-medium">Followed</th>
                  <th className="py-1 text-right font-medium">To look at</th>
                  <th className="py-1 text-right font-medium">Calls</th>
                </tr>
              </thead>
              <tbody>
                {d.perDoctor.map((p) => (
                  <tr key={p.doctor} className="border-t border-border">
                    <td className="py-2">{p.doctor}</td>
                    <td className="py-2 text-right tabular-nums">
                      {p.tracked}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {p.flagged ? (
                        <span className="rounded-full bg-hue-amber-soft px-2 py-0.5 font-semibold text-hue-amber">
                          {p.flagged}
                        </span>
                      ) : (
                        0
                      )}
                    </td>
                    <td className="py-2 text-right tabular-nums">{p.calls}</td>
                  </tr>
                ))}
              </tbody>
            </table>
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
          <ul className="flex flex-col gap-2">
            {d.flagged.map((r) => (
              <li
                key={r.patientUserId}
                className="uv-panel flex flex-col gap-1.5 p-3 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="min-w-44">
                  <p className="text-sm font-semibold">{r.name}</p>
                  <p className="text-xs text-muted-foreground">{r.doctor}</p>
                </div>
                <div className="flex-1">
                  <FlagChips flags={r.flags} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {r.lastCall
                    ? `Last call ${r.lastCall.dayLabel}: ${r.lastCall.outcomeLabel}`
                    : "Not called yet"}
                </p>
              </li>
            ))}
          </ul>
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
