import { Suspense } from "react";
import { redirect } from "next/navigation";
import { FileText, Search, Stethoscope, UserRound } from "lucide-react";
import { prisma } from "@docbook/database";
import {
  clinicPrescribers,
  getOwnedClinic,
  listClinicPrescriptions,
  prescriptionReport,
  requireRoles,
  rxReportPeriod,
  RX_REPORT_PERIODS,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { RxReportView } from "@/components/prescriptions/rx-report";
import { formatDateTime, formatIstDateTime } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "rx", header: "RX number" },
  { id: "version", header: "Version", align: "right", hiddenByDefault: true },
  { id: "doctor", header: "Doctor" },
  { id: "when", header: "Written" },
  { id: "diagnosis", header: "Diagnosis" },
  { id: "medicines", header: "Medicines" },
  { id: "actions", header: "PDF", actions: true },
];

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/prescriptions");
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

  const sp = await searchParams;
  const days = rxReportPeriod(one(sp.days));
  const doctors = await clinicPrescribers(prisma, clinic.id);
  const doctorId = doctors.some((d) => d.id === one(sp.doctor))
    ? one(sp.doctor)
    : null;
  const q = one(sp.q).trim().slice(0, 60);
  const [report, rows] = await Promise.all([
    prescriptionReport(
      prisma,
      { clinicId: clinic.id, doctorProfileId: doctorId },
      days,
    ),
    listClinicPrescriptions(prisma, clinic.id, {
      doctorProfileId: doctorId,
      days,
            q,
      take: 1000,
    }),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <form
        className="uv-panel flex flex-wrap items-end gap-3 p-3.5"
        method="get"
      >
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Period
          <select
            name="days"
            defaultValue={String(days)}
            className="uv-input h-9 w-auto text-sm"
          >
            {RX_REPORT_PERIODS.map((d) => (
              <option key={d} value={d}>
                Last {d} days
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Doctor
          <select
            name="doctor"
            defaultValue={doctorId ?? ""}
            className="uv-input h-9 w-auto text-sm"
          >
            <option value="">All doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
          Search
          <input
            name="q"
            defaultValue={q}
            placeholder="Patient, medicine or RX number"
            className="uv-input h-9 text-sm"
          />
        </label>
        <button type="submit" className="uv-btn-primary h-9">
          <Search className="size-4" aria-hidden />
          Show
        </button>
      </form>

      <RxReportView report={report} showDoctors={!doctorId} />

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold">
            Prescriptions written here
          </h2>
          <span className="text-xs text-muted-foreground">
            Read-only. Only the doctor who wrote one can change it.
          </span>
        </div>
        {rows.length ? (
          <DataList
            listId="clinic-prescriptions"
            label="Prescriptions written here"
            columns={COLUMNS}
            cardsClassName="flex flex-col gap-2"
            rows={rows.map((r) => ({
              id: r.id,
              cells: {
                patient: { v: r.patientName },
                rx: { v: r.rxNumber },
                version: { v: r.version },
                doctor: { v: r.doctorName },
                when: { v: formatDateTime(r.signedAt ?? r.createdAt), sort: new Date(r.signedAt ?? r.createdAt).getTime() },
                diagnosis: { v: r.diagnosis },
                medicines: { v: r.medicines.join(", ") },
                actions: {
                  v: null,
                  node: (
                    <a href={`/api/v1/prescriptions/${r.id}/pdf`} target="_blank" rel="noreferrer" className="text-brand hover:underline">
                      PDF
                    </a>
                  ),
                },
              },
              card: (
                <div className="uv-panel flex flex-wrap items-center justify-between gap-3 p-3.5">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-teal-soft text-hue-teal">
                      <FileText className="size-4" aria-hidden />
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2 text-sm font-medium">
                        <UserRound className="size-3.5 text-muted-foreground" aria-hidden />
                        {r.patientName}
                        {r.rxNumber ? <span className="font-normal text-muted-foreground tabular-nums">{r.rxNumber}</span> : null}
                        {r.version > 1 ? (
                          <span className="rounded-full bg-hue-amber-soft px-2 py-0.5 text-[11px] font-medium text-hue-amber">
                            v{r.version}
                          </span>
                        ) : null}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                        <Stethoscope className="size-3.5" aria-hidden />
                        {r.doctorName} · {formatIstDateTime(r.signedAt ?? r.createdAt)}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {r.diagnosis ? `${r.diagnosis} · ` : ""}
                        {r.medicines.join(", ")}
                      </span>
                    </div>
                  </div>
                  <a href={`/api/v1/prescriptions/${r.id}/pdf`} target="_blank" rel="noreferrer" className="uv-btn-secondary h-9 text-sm">
                    <FileText className="size-4" aria-hidden />
                    PDF
                  </a>
                </div>
              ),
            }))}
          />
        ) : (
          <EmptyState
            icon={<FileText aria-hidden />}
            title="No prescriptions found"
            description="Prescriptions doctors write for visits at your branches appear here."
          />
        )}
      </section>
    </div>
  );
}

export default function ClinicPrescriptionsPage({
  searchParams,
}: {
  searchParams: SP;
}) {
  return (
    <>
      <PageHeader
        title="Prescriptions"
        description="What your doctors prescribe at the clinic, with reports."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
