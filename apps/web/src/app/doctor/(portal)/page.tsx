import {
  BarChart3,
  Bone,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CircleCheck,
  Droplet,
  FilePenLine,
  Hourglass,
  MapPin,
  MessageSquare,
  Stethoscope,
  UserX,
  Users,
} from "lucide-react";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  doctorMorningBrief,
  doctorStrength,
  getDoctorByUserId,
  listDoctorAssociationInbox,
  listDoctorDayQueue,
  requireRoles,
  todayIstDateString,
  toQueueAppointmentDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/ui/page-header";
import { MorningBriefCard } from "@/components/doctor-tools/morning-brief-card";
import { KpiCard } from "@/components/ui/kpi-card";
import { UpcomingBookingsPanel } from "@/components/appointments/upcoming-bookings-panel";
import { loadUpcomingBookings } from "@/lib/upcoming-bookings";
import { EmptyState } from "@/components/ui/empty-state";
import {
  OnboardingChecklist,
  needsOnboardingChecklist,
} from "@/components/doctor/onboarding-checklist";
import { PendingAssociationInbox } from "@/components/associations/pending-association-inbox";
import { ProfileStrengthCard } from "@/components/profile/profile-strength-card";
import { PatientConfirmedBadge } from "@/components/appointments/patient-confirmed-badge";
import { humanizeEnum } from "@/lib/status";
import { dayGreeting, todayLongLabel } from "@/lib/greeting";
import { HUE_TILE } from "@/lib/hues";
import { InitialsAvatar, NextUpCard, QuickActionsGrid, TimePill, type QuickAction } from "@/components/dashboard/home-parts";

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
  if (!ctx) redirect("/login?next=/doctor");

  // A PA or assistant works from the day queue.
  if (!ctx.roles.includes("DOCTOR") && ctx.roles.includes("DOCTOR_ASSISTANT")) redirect("/doctor/appointments");
  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const doctor = await getDoctorByUserId(prisma, ctx.me.user.id);
  if (!doctor) redirect("/register/doctor");

  const date = todayIstDateString();
  const now = new Date();
  const [queueRaw, associationInbox, strength, confirmedAhead, upcoming, brief] = await Promise.all([
    listDoctorDayQueue(prisma, ctx.me.user.id, { date }),
    listDoctorAssociationInbox(prisma, ctx.me.user.id).catch(() => []),
    doctorStrength(prisma, doctor.id).catch(() => null),
    // Upcoming visits in the next 36 hours the patient has confirmed from the reminder.
    prisma.appointment
      .count({
        where: {
          doctorProfileId: doctor.id,
          status: "CONFIRMED",
          patientConfirmedAt: { not: null },
          startsAt: { gte: now, lt: new Date(now.getTime() + 36 * 3_600_000) },
        },
      })
      .catch(() => 0),
    loadUpcomingBookings(prisma, { doctorProfileId: doctor.id }, { todayIst: date }).catch(() => ({ days: [], total: 0, shown: 0 })),
    // Plan D3: today at a glance (only for the doctor's own account).
    ctx.roles.includes("DOCTOR") ? doctorMorningBrief(prisma, ctx.me.user.id, now).catch(() => null) : Promise.resolve(null),
  ]);
  const queue = queueRaw.map(toQueueAppointmentDto);
  const kpi = summarizeQueue(queue);
  const nextUp = queue.find(
    (a) =>
      a.status === "CONFIRMED" ||
      a.status === "CHECKED_IN" ||
      a.status === "IN_CONSULTATION",
  );
  const displayName = doctor.displayName ?? ctx.me.user.name;
  const givenName = (displayName.split(/\s+/)[0] ?? displayName).replace(
    /^dr\.?$/i,
    "",
  );
  const honorificName =
    givenName ||
    displayName.replace(/^dr\.?\s+/i, "").trim() ||
    displayName;
  const alreadyTitled = /^dr\.?\b/i.test(displayName.trim());
  const greeting = alreadyTitled
    ? `${dayGreeting()}, ${displayName}`
    : `${dayGreeting()}, Dr ${honorificName}`;
  const actions: QuickAction[] = [
    { href: "/doctor/appointments", label: t("portal.dayQueue"), icon: CalendarDays, hue: "teal" },
    { href: "/doctor/prescriptions", label: t("nav.qaWriteRx"), icon: FilePenLine, hue: "lavender" },
    { href: "/doctor/slots", label: t("nav.qaSchedule"), icon: CalendarClock, hue: "sky" },
    { href: "/doctor/patients", label: t("nav.qaPatients"), icon: Users, hue: "mint" },
    { href: "/doctor/messages", label: t("nav.qaMessages"), icon: MessageSquare, hue: "peach" },
    { href: "/doctor/sugar-care", label: t("nav.qaSugarCare"), icon: Droplet, hue: "amber" },
    { href: "/doctor/joint-care", label: t("nav.qaJointCare"), icon: Bone, hue: "rose" },
    { href: "/doctor/analytics", label: t("portal.analytics"), icon: BarChart3, hue: "teal" },
  ];

  return (
    <>
      <PageHeader
        className="uv-fade-up"
        title={greeting}
        description={todayLongLabel()}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/doctor/appointments" className="uv-btn-primary h-10 max-md:min-h-11">
              {t("portal.dayQueue")}
            </Link>
            {doctor.verificationStatus === "APPROVED" ? (
              <Link
                href={`/doctor/${doctor.slug}`}
                className="uv-btn-ghost h-10 max-md:min-h-11"
              >
                {t("portal.publicProfile")}
              </Link>
            ) : (
              <Link
                href="/register/doctor"
                className="uv-btn-ghost h-10 max-md:min-h-11"
              >
                {t("portal.editOnboarding")}
              </Link>
            )}
          </div>
        }
      />

      <div className="uv-fade-up-delay flex flex-wrap items-center gap-2">
        <StatusBadge status={doctor.verificationStatus} />
        {doctor.onboardingStep ? (
          <StatusBadge
            status={doctor.onboardingStep}
            label={`Onboarding: ${humanizeEnum(doctor.onboardingStep)}`}
          />
        ) : null}
      </div>

      {needsOnboardingChecklist(doctor) ? (
        <div className="uv-fade-up-delay">
          <OnboardingChecklist doctor={doctor} />
        </div>
      ) : null}

      {strength && !needsOnboardingChecklist(doctor) ? (
        <div className="uv-fade-up-delay">
          <ProfileStrengthCard
            score={strength.score}
            items={strength.items}
            reason="Profiles with a photo and bio get more bookings"
          />
        </div>
      ) : null}

      <section className="uv-fade-up-delay grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
        <KpiCard label="Today's appointments" value={kpi.total} tone="teal" icon={<CalendarDays aria-hidden />} />
        <KpiCard label="Waiting / in consult" value={kpi.waiting} tone="amber" icon={<Hourglass aria-hidden />} />
        <KpiCard label="Completed" value={kpi.completed} tone="mint" icon={<CircleCheck aria-hidden />} />
        <KpiCard label="No-shows" value={kpi.noShow} tone="rose" icon={<UserX aria-hidden />} />
        <KpiCard label="Confirmed by patient" value={confirmedAhead} hint="Next 36 hours" tone="mint" icon={<CalendarCheck aria-hidden />} />
      </section>

      {associationInbox.length > 0 ? (
        <div className="uv-fade-up-delay">
          <PendingAssociationInbox
            role="doctor"
            manageHref="/doctor/associations"
            initialItems={associationInbox.map((item) => ({
              ...item,
              createdAt: item.createdAt.toISOString(),
            }))}
          />
        </div>
      ) : null}


      <div className="uv-fade-up-delay grid gap-5 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-3">
          <NextUpCard
            title={t("nav.nextUp")}
            href="/doctor/appointments"
            linkLabel="Open board"
            emptyText="Nobody waiting right now."
            next={
              nextUp
                ? {
                    name: nextUp.patient?.name ?? "Patient",
                    startsAt: nextUp.startsAt,
                    status: nextUp.status,
                    tokenNumber: nextUp.tokenNumber,
                  }
                : null
            }
          />
          <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-base font-semibold">Today&apos;s queue</h2>
              <Link
                href="/doctor/appointments"
                className="text-sm font-medium text-brand"
              >
                Open board
              </Link>
            </div>
            {queue.length === 0 ? (
              <EmptyState art="calendar"
                title="No appointments today"
                description="When patients book, they will show up here."
              />
            ) : (
              <ul className="divide-y divide-border">
                {queue.slice(0, 8).map((a) => (
                  <li
                    key={a.id}
                    className="flex min-h-11 items-center gap-3 py-2.5"
                  >
                    <InitialsAvatar name={a.patient?.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {a.patient?.name ?? "Patient"}
                      </p>
                      {a.tokenNumber != null ? (
                        <p className="text-xs text-muted-foreground">
                          Token {a.tokenNumber}
                        </p>
                      ) : null}
                    </div>
                    <TimePill kind="time" value={a.startsAt} />
                    <PatientConfirmedBadge confirmedAt={a.patientConfirmedAt} status={a.status} className="max-sm:hidden" />
                    <StatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <QuickActionsGrid title={t("nav.quickActions")} items={actions} className="lg:col-span-2" />
      </div>

      {brief ? (
        <div className="uv-fade-up-delay">
          <MorningBriefCard brief={brief} />
        </div>
      ) : null}

      <section className="uv-fade-up-delay-2 uv-panel grid gap-4 p-4 text-sm sm:grid-cols-2 sm:p-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-2xl ${HUE_TILE.lavender}`}>
            <Stethoscope className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="text-base font-semibold">{t("portal.specialities")}</h2>
            {doctor.specialities.length ? (
              <p className="text-muted-foreground">
                {doctor.specialities.map((s) => s.speciality.name).join(", ")}
              </p>
            ) : (
              <p className="text-muted-foreground">
                None yet — patients find you by speciality.{" "}
                <Link href="/register/doctor" className="font-medium text-brand underline-offset-2 hover:underline">
                  Add specialities
                </Link>
              </p>
            )}
          </div>
        </div>
        <div className="flex min-w-0 items-start gap-3">
          <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-2xl ${HUE_TILE.sky}`}>
            <MapPin className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="text-base font-semibold">
              {t("portal.locations")}
            </h2>
            {doctor.locations.length ? (
              <ul className="text-muted-foreground">
                {doctor.locations.map((l) => (
                  <li key={l.id}>
                    {l.name}, {l.city}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">
                No practice location — patients can&apos;t book you yet.{" "}
                <Link href="/register/doctor" className="font-medium text-brand underline-offset-2 hover:underline">
                  Add a location
                </Link>
              </p>
            )}
          </div>
        </div>
      </section>

      <UpcomingBookingsPanel data={upcoming} href="/doctor/appointments" patientBase="/doctor/patients" className="uv-fade-up-delay-2" />
    </>
  );
}

export default function DoctorDashboardPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
