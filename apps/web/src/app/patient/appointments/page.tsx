import { Suspense } from "react";
import { House } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listPatientAppointments,
  requireRoles,
  toAppointmentDto,
  visitChangeInfo,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { VisitStatusBadge } from "@/components/visits/visit-status-badge";
import { AppointmentActions } from "./appointment-actions";
import { getTranslator } from "@/lib/i18n/server-t";
import { QueuePosition } from "@/components/engagement/queue-position";
import { formatIstDateTime } from "@/lib/format-ist";
import { comingFirst, visitIsOver } from "@/lib/visit-time";
import { getStatusMeta } from "@/lib/status";
import { DataList } from "@/components/ui/data-list/data-list";

const todayIst = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const istDay = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);

function formatIst(iso: string) {
  return formatIstDateTime(iso);
}

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/appointments");

  try {
    requireRoles(ctx.roles, [
      "PATIENT",
      "DOCTOR",
      "CLINIC_OWNER",
      "CLINIC_STAFF",
      "SUPER_ADMIN",
    ]);
  } catch {
    redirect("/forbidden");
  }

  const rows = await listPatientAppointments(prisma, ctx.me.user.id);
  const open = ["HELD", "PENDING_CONFIRMATION", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"];
  const appointments = comingFirst(rows.map(toAppointmentDto), (a) => open.includes(a.status));
  // What the patient may change on each upcoming visit (policy + refund).
  const changeable = appointments.filter((a) => ["HELD", "PENDING_CONFIRMATION", "CONFIRMED"].includes(a.status));
  const options = Object.fromEntries(
    await Promise.all(
      changeable.map(async (a) => [a.id, (await visitChangeInfo(prisma, ctx.me.user.id, a.id)).options] as const),
    ),
  );

  // The same words as VisitStatusBadge, for search and export.
  const statusText = (a: (typeof appointments)[number]) => {
    const over = visitIsOver(a);
    if (a.status === "COMPLETED") return t("engage.visitAttended");
    if (a.status === "NO_SHOW") return t("engage.visitMissed");
    if (over && ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(a.status)) return t("engage.visitNotMarked");
    return getStatusMeta(over && ["PENDING_CONFIRMATION", "HELD"].includes(a.status) ? "EXPIRED" : a.status).label;
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-8">
      <div className="uv-fade-up flex flex-col gap-1 sm:gap-2">
        <h1 className="hidden font-heading text-4xl font-semibold tracking-tight md:block">
          Visits
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Cancel or reschedule upcoming visits. Holds expire in five minutes if
          not confirmed.
        </p>
      </div>

      {appointments.length === 0 ? (
        <p className="uv-fade-up-delay text-muted-foreground">
          No appointments yet.{" "}
          <Link
            href="/search"
            className="text-primary underline-offset-4 hover:underline"
          >
            Find a doctor
          </Link>
          .
        </p>
      ) : (
        <DataList
          listId="patient-visits"
          label="Visits"
          className="uv-fade-up-delay"
          cardsClassName="flex flex-col gap-4"
          columns={[
            { id: "when", header: "When" },
            { id: "doctor", header: "Doctor" },
            { id: "status", header: "Status" },
            { id: "type", header: "Type" },
            { id: "for", header: "For" },
            { id: "place", header: "Place" },
            { id: "fee", header: "Fee (₹)", align: "right" },
            { id: "actions", header: "Actions", actions: true },
          ]}
          rows={appointments.map((a) => ({
            id: a.id,
            cells: {
              when: { v: formatIst(a.startsAt), sort: a.startsAt },
              doctor: { v: a.doctor.displayName ?? a.doctor.slug },
              status: { v: statusText(a), node: <VisitStatusBadge status={a.status} over={visitIsOver(a)} /> },
              type: { v: a.modality === "TELEMEDICINE" ? "Video" : a.modality === "HOME_VISIT" ? "Home visit" : "In person" },
              for: { v: a.familyMember?.fullName ?? "Me" },
              place: {
                v:
                  a.modality === "HOME_VISIT" && a.visitAddress
                    ? [a.visitAddress, a.visitPincode].filter(Boolean).join(", ")
                    : a.clinicBranch
                      ? `${a.clinicBranch.name}, ${a.clinicBranch.city}`
                      : a.practiceLocation
                        ? `${a.practiceLocation.name}, ${a.practiceLocation.city}`
                        : null,
              },
              fee: { v: a.feePaise != null ? a.feePaise / 100 : null, node: a.feePaise != null ? `₹${(a.feePaise / 100).toFixed(0)}` : undefined },
              actions: {
                v: null,
                node: (
                  <div className="flex flex-wrap items-center gap-2">
                    <AppointmentActions
                      appointmentId={a.id}
                      status={a.status}
                      modality={a.modality}
                      doctorName={a.doctor.displayName ?? a.doctor.slug}
                      startsAt={a.startsAt}
                      today={todayIst()}
                      over={visitIsOver(a)}
                      options={options[a.id] ?? null}
                    />
                    {["CONFIRMED", "CHECKED_IN", "HELD"].includes(a.status) && !visitIsOver(a) ? (
                      <Link href={`/patient/check-in/${a.id}`} className="uv-btn-secondary h-9 text-sm">
                        {t("engage.ciOpen")}
                      </Link>
                    ) : a.status === "COMPLETED" ? (
                      <>
                        <Link href={`/patient/visit/${a.id}`} className="uv-btn-secondary h-9 text-sm">
                          {t("engage.visitSummary")}
                        </Link>
                        <Link href={`/patient/feedback/${a.id}`} className="uv-btn-ghost h-9 text-sm">
                          {t("engage.fbTitle")}
                        </Link>
                      </>
                    ) : null}
                  </div>
                ),
              },
            },
            card: (
            <div className="uv-panel flex flex-col gap-3 p-5">
              <div className="flex flex-col gap-1">
                <p className="font-heading text-lg font-medium">
                  {a.doctor.displayName}
                </p>
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>{formatIst(a.startsAt)}</span>
                  <VisitStatusBadge status={a.status} over={visitIsOver(a)} />
                  {a.modality === "TELEMEDICINE" ? <span>Video</span> : null}
                  {a.modality === "HOME_VISIT" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-hue-peach-soft px-2 py-0.5 text-xs font-medium text-hue-peach">
                      <House className="size-3" aria-hidden /> Home visit
                    </span>
                  ) : null}
                  {a.feePaise != null ? (
                    <span>₹{(a.feePaise / 100).toFixed(0)}</span>
                  ) : null}
                </p>
                {a.modality === "HOME_VISIT" && a.visitAddress ? (
                  <p className="text-sm text-muted-foreground">
                    At {a.visitAddress}
                    {a.visitPincode ? `, ${a.visitPincode}` : ""}
                  </p>
                ) : null}
                {a.familyMember ? (
                  <p className="text-sm text-muted-foreground">
                    For {a.familyMember.fullName}
                  </p>
                ) : null}
                {a.practiceLocation ? (
                  <p className="text-sm text-muted-foreground">
                    {a.practiceLocation.name}, {a.practiceLocation.city}
                  </p>
                ) : null}
                {a.clinicBranch ? (
                  <p className="text-sm text-muted-foreground">
                    {a.clinicBranch.name}, {a.clinicBranch.city}
                  </p>
                ) : null}
              </div>
              <AppointmentActions
                appointmentId={a.id}
                status={a.status}
                modality={a.modality}
                doctorName={a.doctor.displayName ?? a.doctor.slug}
                startsAt={a.startsAt}
                today={todayIst()}
                over={visitIsOver(a)}
                options={options[a.id] ?? null}
              />
              {["CONFIRMED", "CHECKED_IN", "HELD"].includes(a.status) && !visitIsOver(a) ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  <Link href={`/patient/check-in/${a.id}`} className="uv-btn-secondary h-9 text-sm">
                    {t("engage.ciOpen")}
                  </Link>
                  {istDay(a.startsAt) === todayIst() ? <QueuePosition appointmentId={a.id} /> : null}
                </div>
              ) : a.status === "COMPLETED" ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  <Link href={`/patient/visit/${a.id}`} className="uv-btn-secondary h-9 text-sm">
                    {t("engage.visitSummary")}
                  </Link>
                  <Link href={`/patient/feedback/${a.id}`} className="uv-btn-ghost h-9 text-sm">
                    {t("engage.fbTitle")}
                  </Link>
                </div>
              ) : null}
            </div>
            ),
          }))}
        />
      )}

      <div className="flex flex-wrap gap-3">
        <Link href="/search" className="uv-btn-primary h-10 w-fit">
          Book again
        </Link>
        <Link href="/patient/telemedicine" className="uv-btn-ghost h-10 w-fit">
          Telemedicine bookings
        </Link>
        <Link href="/patient" className="uv-btn-ghost h-10 w-fit">
          Back to patient home
        </Link>
      </div>
    </div>
  );
}

export default function PatientAppointmentsPage() {
  return (
    <PageShell width="lg" chrome="app" title="Visits">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
