import { CalendarDays, CircleCheck, Hourglass, UserX } from "lucide-react";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  clinicStrength,
  listClinicAssociationInbox,
  listClinicDayQueue,
  requireRoles,
  todayIstDateString,
  toQueueAppointmentDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import {
  clinicPortalGate,
  isMissingClinicBranch,
} from "@/lib/clinic-portal";
import { getRequestMemberClinic } from "@/lib/clinic-portal-redirect";
import { getTranslator } from "@/lib/i18n/server-t";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { UpcomingBookingsPanel } from "@/components/appointments/upcoming-bookings-panel";
import { loadUpcomingBookings } from "@/lib/upcoming-bookings";
import { EmptyState } from "@/components/ui/empty-state";
import { PendingAssociationInbox } from "@/components/associations/pending-association-inbox";
import { ProfileStrengthCard } from "@/components/profile/profile-strength-card";
import { PatientConfirmedBadge } from "@/components/appointments/patient-confirmed-badge";
import { humanizeEnum, fmtTime } from "@/lib/status";
import { dayGreeting, todayLongLabel } from "@/lib/greeting";

function BranchRequired({
  name,
  actionLabel,
}: {
  name?: string;
  actionLabel: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-heading text-3xl font-semibold tracking-tight">
        {name ?? "Clinic"}
      </h1>
      <p className="text-sm text-muted-foreground">
        Add at least one branch with a Google Maps location before opening the
        clinic dashboard.
      </p>
      <Link
        href="/register/clinic"
        className="uv-btn-primary h-11 w-fit touch-manipulation"
      >
        {actionLabel}
      </Link>
    </div>
  );
}

function summarizeQueue(
  rows: Array<{ status: string }>,
): { total: number; waiting: number; completed: number; noShow: number } {
  let waiting = 0;
  let completed = 0;
  let noShow = 0;
  for (const row of rows) {
    if (row.status === "CHECKED_IN" || row.status === "IN_CONSULTATION") {
      waiting += 1;
    } else if (row.status === "COMPLETED") {
      completed += 1;
    } else if (row.status === "NO_SHOW") {
      noShow += 1;
    }
  }
  return { total: rows.length, waiting, completed, noShow };
}

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic");

  const isOwner =
    ctx.roles.includes("CLINIC_OWNER") || ctx.roles.includes("SUPER_ADMIN");
  const isStaff = ctx.roles.includes("CLINIC_STAFF");

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect(isStaff ? "/forbidden" : "/register/clinic");
  }

  const clinic = await getRequestMemberClinic(ctx.me.user.id);
  const gate = clinicPortalGate({
    roles: ctx.roles,
    hasClinic: clinic != null,
    branchCount: clinic?.branches.length ?? 0,
  });
  if (gate.action === "redirect") redirect(gate.href);
  if (!clinic || gate.action === "empty") {
    return (
      <BranchRequired
        name={clinic?.name}
        actionLabel={t("portal.editOnboarding")}
      />
    );
  }

  const date = todayIstDateString();
  let queue: ReturnType<typeof toQueueAppointmentDto>[];
  let associationInbox: Awaited<
    ReturnType<typeof listClinicAssociationInbox>
  > = [];
  try {
    const [queueRaw, inbox] = await Promise.all([
      listClinicDayQueue(prisma, ctx.me.user.id, { date }),
      isOwner
        ? listClinicAssociationInbox(prisma, ctx.me.user.id).catch(() => [])
        : Promise.resolve([]),
    ]);
    queue = queueRaw.map(toQueueAppointmentDto);
    associationInbox = inbox;
  } catch (error) {
    if (!isMissingClinicBranch(error)) throw error;
    const fallback = clinicPortalGate({
      roles: ctx.roles,
      hasClinic: error.code !== "CLINIC_NOT_FOUND",
      branchCount: 0,
    });
    if (fallback.action === "redirect") redirect(fallback.href);
    return (
      <BranchRequired
        name={clinic.name}
        actionLabel={t("portal.editOnboarding")}
      />
    );
  }
  const kpi = summarizeQueue(queue);
  const upcoming = await loadUpcomingBookings(
    prisma,
    { OR: [{ clinicBranch: { clinicId: clinic.id } }, { association: { clinicId: clinic.id } }] },
    { todayIst: date },
  ).catch(() => ({ days: [], total: 0, shown: 0 }));
  // Owners see how complete the clinic profile is (hidden at 100%).
  const strength = isOwner ? await clinicStrength(prisma, clinic.id).catch(() => null) : null;
  const nextUp = queue.find(
    (a) =>
      a.status === "CONFIRMED" ||
      a.status === "CHECKED_IN" ||
      a.status === "IN_CONSULTATION",
  );
  const greeting = `${dayGreeting()}, ${clinic.name}`;

  return (
    <>
      <PageHeader
        className="uv-fade-up"
        title={greeting}
        description={todayLongLabel()}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/clinic/appointments"
              className="uv-btn-primary h-10 max-md:min-h-11"
            >
              {t("portal.opdQueue")}
            </Link>
            {clinic.verificationStatus === "APPROVED" ? (
              <Link
                href={`/clinic/${clinic.slug}`}
                className="uv-btn-ghost h-10 max-md:min-h-11"
              >
                {t("portal.publicProfile")}
              </Link>
            ) : isOwner ? (
              <Link
                href="/register/clinic"
                className="uv-btn-ghost h-10 max-md:min-h-11"
              >
                {t("portal.editOnboarding")}
              </Link>
            ) : null}
          </div>
        }
      />

      <div className="uv-fade-up-delay flex flex-wrap items-center gap-2">
        <StatusBadge status={clinic.verificationStatus} />
        {clinic.onboardingStep ? (
          <StatusBadge
            status={clinic.onboardingStep}
            label={`Onboarding: ${humanizeEnum(clinic.onboardingStep)}`}
          />
        ) : null}
      </div>

      {strength ? (
        <div className="uv-fade-up-delay">
          <ProfileStrengthCard
            score={strength.score}
            items={strength.items}
            reason="Clinics with a logo, description and doctor timings get more bookings"
          />
        </div>
      ) : null}

      <section className="uv-fade-up-delay grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <KpiCard label="Today's appointments" value={kpi.total} tone="teal" icon={<CalendarDays aria-hidden />} />
        <KpiCard label="Waiting / in consult" value={kpi.waiting} tone="amber" icon={<Hourglass aria-hidden />} />
        <KpiCard label="Completed" value={kpi.completed} tone="mint" icon={<CircleCheck aria-hidden />} />
        <KpiCard label="No-shows" value={kpi.noShow} tone="rose" icon={<UserX aria-hidden />} />
      </section>

      {associationInbox.length > 0 ? (
        <div className="uv-fade-up-delay">
          <PendingAssociationInbox
            role="clinic"
            manageHref="/clinic/associations"
            initialItems={associationInbox.map((item) => ({
              ...item,
              createdAt: item.createdAt.toISOString(),
            }))}
          />
        </div>
      ) : null}


      <div className="uv-fade-up-delay-2 grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-base font-semibold">Today&apos;s queue</h2>
            <Link
              href="/clinic/appointments"
              className="text-sm font-medium text-brand"
            >
              Open board
            </Link>
          </div>
          {queue.length === 0 ? (
            <EmptyState art="calendar"
              title="No appointments today"
              description="OPD visits for this clinic will appear here."
            />
          ) : (
            <ul className="divide-y divide-border">
              {queue.slice(0, 8).map((a) => (
                <li
                  key={a.id}
                  className="flex min-h-11 items-center gap-3 py-2.5"
                >
                  <div className="w-16 shrink-0 text-sm font-medium tabular-nums">
                    {fmtTime(a.startsAt)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {a.patient?.name ?? "Patient"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {a.doctor?.displayName ?? "Doctor"}
                      {a.tokenNumber != null ? ` · Token ${a.tokenNumber}` : ""}
                    </p>
                  </div>
                  <PatientConfirmedBadge confirmedAt={a.patientConfirmedAt} status={a.status} className="max-sm:hidden" />
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="flex flex-col gap-4">
          <section className="uv-panel flex flex-col gap-2 p-4 sm:p-5">
            <h2 className="text-base font-semibold">Next patient</h2>
            {nextUp ? (
              <>
                <p className="text-lg font-semibold">
                  {nextUp.patient?.name ?? "Patient"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {fmtTime(nextUp.startsAt)}
                  {nextUp.doctor?.displayName
                    ? ` · ${nextUp.doctor.displayName}`
                    : ""}
                </p>
                <StatusBadge status={nextUp.status} />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nobody waiting right now.
              </p>
            )}
          </section>
          <section className="uv-panel flex flex-col gap-2 p-4 text-sm sm:p-5">
            <h2 className="text-base font-semibold">{t("portal.branches")}</h2>
            <ul className="text-muted-foreground">
              {clinic.branches.map((b) => (
                <li key={b.id}>
                  {b.isPrimary ? "★ " : ""}
                  {b.name}, {b.city}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <UpcomingBookingsPanel data={upcoming} href="/clinic/appointments" showDoctor patientBase="/clinic/patients" className="uv-fade-up-delay-2" />
    </>
  );
}

export default function ClinicDashboardPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
