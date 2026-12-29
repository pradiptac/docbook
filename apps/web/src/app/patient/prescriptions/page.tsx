import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  currentVerifyCodes,
  listPatientPrescriptions,
  requireRoles,
  toPrescriptionDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { RemindMeButton } from "@/components/engagement/remind-me-button";
import { ShareRxButton } from "@/components/prescriptions/share-rx-button";
import { rxVerifyUrl } from "@/lib/rx-pdf";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { fmtDateTime } from "@/lib/status";
import { patientRxInstruction } from "@docbook/validation";
import { patientRxLocale } from "@/lib/rx-language";
import { RxLanguagePicker } from "@/components/prescriptions/rx-language-picker";
import { ArrowLeft, CalendarCheck2, FileText, Pill, Stethoscope } from "lucide-react";
import { DataList } from "@/components/ui/data-list/data-list";

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/prescriptions");
  try {
    requireRoles(ctx.roles, ["PATIENT", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }

  const rxLang = await patientRxLocale((await searchParams).rxlang);
  const rows = (
    await listPatientPrescriptions(prisma, ctx.me.user.id)
  ).map(toPrescriptionDto);
  const reminded = await prisma.medicineReminder.findMany({
    where: { userId: ctx.me.user.id, prescriptionItemId: { not: null } },
    select: { prescriptionItemId: true },
  });
  const itemIds = new Set(reminded.map((r) => r.prescriptionItemId));
  const codes = await currentVerifyCodes(prisma, rows.map((p) => p.id));
  const withReminders = new Set(rows.filter((p) => p.items.some((i) => itemIds.has(i.id))).map((p) => p.id));

  const actions = (p: (typeof rows)[number]) => (
    <div className="flex flex-wrap gap-2">
      <RemindMeButton prescriptionId={p.id} initiallyOn={withReminders.has(p.id)} />
      <a href={`/api/v1/prescriptions/${p.id}/pdf`} target="_blank" rel="noreferrer" className="uv-btn-secondary h-9 text-sm">
        <FileText className="size-4" aria-hidden />
        {p.rxNumber ? "Prescription PDF" : "Printable copy"}
      </a>
      <Link href={`/dose-chart/${p.id}`} className="uv-btn-secondary h-9 text-sm">
        <CalendarCheck2 className="size-4 text-hue-peach" aria-hidden />
        Dose chart
      </Link>
      {codes.get(p.id) ? (
        <ShareRxButton
          prescriptionId={p.id}
          rxNumber={p.rxNumber ?? null}
          verifyUrl={rxVerifyUrl(codes.get(p.id)!)}
          doctorName={p.doctor.displayName ?? p.doctor.slug}
        />
      ) : null}
      {p.appointmentId ? (
        <Link href={`/patient/visit/${p.appointmentId}`} className="uv-btn-ghost h-9 text-sm">
          Visit summary
        </Link>
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="uv-fade-up"
        eyebrow="Your care"
        title="Prescriptions"
        description="Medicines issued after your visits."
        actions={
          <Link href="/patient" className="uv-btn-ghost h-9 text-sm">
            <ArrowLeft className="size-4" aria-hidden />
            Patient home
          </Link>
        }
      />

      {rows.length === 0 ? (
        <EmptyState art="pills" motion="pillReminder"
          icon={<Pill aria-hidden />}
          title="No prescriptions yet"
          description="When a doctor writes a prescription after your visit, it shows up here."
          action={
            <Link href="/search" className="uv-btn-primary h-9 text-sm">
              Find a doctor
            </Link>
          }
        />
      ) : (
        <DataList
          listId="patient-prescriptions"
          label="Prescriptions"
          className="uv-fade-up-delay"
          toolbarEnd={<RxLanguagePicker value={rxLang} />}
          columns={[
            { id: "date", header: "Date" },
            { id: "doctor", header: "Doctor" },
            { id: "number", header: "Rx number" },
            { id: "medicines", header: "Medicines" },
            { id: "notes", header: "Notes" },
            { id: "actions", header: "Actions", actions: true },
          ]}
          rows={rows.map((p) => ({
            id: p.id,
            cells: {
              date: { v: fmtDateTime(p.createdAt), sort: new Date(p.createdAt).getTime() },
              doctor: { v: p.doctor.displayName ?? p.doctor.slug },
              number: { v: p.rxNumber },
              medicines: {
                v:
                  p.items
                    .map((i) => [i.medicineName, i.dosage, i.frequency, i.timing, i.duration, i.instructions].filter(Boolean).join(" · "))
                    .join("; ") || null,
              },
              notes: { v: p.notes },
              actions: { v: null, node: actions(p) },
            },
            card: (
            <div className="uv-panel flex flex-col gap-3 p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink"
                  >
                    <Stethoscope className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {p.doctor.displayName ?? p.doctor.slug}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {fmtDateTime(p.createdAt)}
                      {p.rxNumber ? ` · ${p.rxNumber}` : ""}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">
                  {p.items.length} {p.items.length === 1 ? "medicine" : "medicines"}
                </span>
              </div>
              <ul className="divide-y divide-border rounded-lg border border-border">
                {p.items.map((i) => (
                  <li key={i.id} className="flex items-start gap-2.5 px-3 py-2">
                    <Pill className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden />
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{i.medicineName}</p>
                      <p className="text-xs text-muted-foreground">
                        {[i.dosage, i.frequency, i.timing, i.duration].filter(Boolean).join(" · ")}
                        {i.instructions ? ` · ${i.instructions}` : ""}
                      </p>
                      {patientRxInstruction(i, rxLang) ? (
                        <p lang={rxLang} className="mt-0.5 text-sm font-medium text-hue-teal">
                          {patientRxInstruction(i, rxLang)}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
              {p.notes ? (
                <p className="rounded-lg bg-muted px-3 py-2 text-muted-foreground">{p.notes}</p>
              ) : null}
              {actions(p)}
            </div>
            ),
          }))}
        />
      )}
    </div>
  );
}

export default function PatientPrescriptionsPage({ searchParams }: { searchParams: SP }) {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
