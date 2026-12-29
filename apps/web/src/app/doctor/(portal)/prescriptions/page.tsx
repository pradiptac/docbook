import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listDoctorPrescriptions,
  requireRoles,
  toPrescriptionDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { RxForm } from "./rx-form";
import { LabSuggestForm } from "./lab-suggest-form";
import { BarChart3, Pill } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { getStatusMeta } from "@/lib/status";
import { formatDateTime } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "when", header: "Written" },
  { id: "rx", header: "RX number" },
  { id: "version", header: "Version", align: "right", hiddenByDefault: true },
  { id: "medicines", header: "Medicines" },
  { id: "actions", header: "Open", actions: true },
];

const links = (id: string) => (
  <span className="flex flex-wrap gap-1">
    <a href={`/api/v1/prescriptions/${id}/pdf`} target="_blank" rel="noreferrer" className="uv-btn-ghost h-8 text-xs">
      Open PDF
    </a>
    <a href={`/dose-chart/${id}`} target="_blank" rel="noreferrer" className="uv-btn-ghost h-8 text-xs">
      Dose chart
    </a>
  </span>
);

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/prescriptions");
  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const doctor = await prisma.doctorProfile.findUnique({
    where: { userId: ctx.me.user.id },
  });
  if (!doctor) redirect("/register/doctor");

  const eligible = await prisma.appointment.findMany({
    where: {
      doctorProfileId: doctor.id,
      status: { in: ["COMPLETED", "IN_CONSULTATION"] },
      prescription: null,
    },
    include: {
      patient: { select: { name: true } },
    },
    orderBy: { startsAt: "desc" },
    take: 30,
  });

  const suggestVisits = await prisma.appointment.findMany({
    where: { doctorProfileId: doctor.id, status: { in: ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "COMPLETED"] } },
    include: { patient: { select: { name: true } } },
    orderBy: { startsAt: "desc" },
    take: 30,
  });

  const prescriptions = (
        await listDoctorPrescriptions(prisma, ctx.me.user.id, 1000)
  ).map(toPrescriptionDto);

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {t("portal.practice")}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {t("portal.prescriptions")}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.prescriptionsSupport")}
        </p>
        <Link href="/doctor/prescriptions/reports" className="uv-btn-secondary h-9 w-fit text-sm">
          <BarChart3 className="size-4 text-hue-teal" aria-hidden />
          Prescription report
        </Link>
      </div>

      <section className="uv-fade-up-delay flex flex-col gap-3">
        <h2 className="font-heading text-xl font-medium">{t("portal.write")}</h2>
        <RxForm
          completedAppointments={eligible.map((a) => ({
            id: a.id,
            label: `${a.patient.name}, ${formatDateTime(a.startsAt)}, ${getStatusMeta(a.status).label}`,
          }))}
        />
      </section>

      <section className="uv-fade-up-delay flex flex-col gap-3" id="lab-tests">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-heading text-xl font-medium">{t("labs.suggestTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("labs.suggestIntro")}</p>
        </div>
        <LabSuggestForm
          visits={suggestVisits.map((a) => ({
            id: a.id,
            label: `${a.patient.name}, ${formatDateTime(a.startsAt)}`,
          }))}
        />
      </section>

      <section className="uv-fade-up-delay-2 flex flex-col gap-3">
        <h2 className="font-heading text-xl font-medium">{t("portal.recent")}</h2>
        {prescriptions.length === 0 ? (
          <EmptyState art="pills" motion="pillReminder"
            icon={<Pill aria-hidden />}
            title="No prescriptions yet"
            description="Prescriptions you write after a completed visit appear here."
          />
        ) : (
          <DataList
            listId="doctor-prescriptions"
            label={t("portal.prescriptions")}
            columns={COLUMNS}
            cardsClassName="flex flex-col gap-3"
            rows={prescriptions.map((p) => ({
              id: p.id,
              cells: {
                when: { v: formatDateTime(p.createdAt), sort: new Date(p.createdAt).getTime() },
                rx: { v: p.rxNumber },
                version: { v: p.version },
                medicines: { v: p.items.map((i) => `${i.medicineName}, ${i.dosage}, ${i.frequency}, ${i.duration}`).join("; ") },
                actions: { v: null, node: links(p.id) },
              },
              card: (
                <div className="uv-panel p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">
                      {formatDateTime(p.createdAt)}
                      {p.rxNumber ? (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {p.rxNumber} · v{p.version}
                        </span>
                      ) : null}
                    </p>
                    {links(p.id)}
                  </div>
                  <ul className="mt-2 text-muted-foreground">
                    {p.items.map((i) => (
                      <li key={i.id}>
                        {i.medicineName} — {i.dosage}, {i.frequency}, {i.duration}
                      </li>
                    ))}
                  </ul>
                </div>
              ),
            }))}
          />
        )}
      </section>

      <Link href="/doctor" className="uv-btn-ghost h-10 w-fit">
        {t("portal.backToDoctorDashboard")}
      </Link>
    </div>
  );
}

export default function DoctorPrescriptionsPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
