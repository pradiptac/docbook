import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlarmClock,
  BellRing,
  HeartPulse,
  CalendarDays,
  FileText,
  Syringe,
  Baby,
  CalendarHeart,
  Droplet,
  Search,
  Users,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  familyDue,
  listMyDoctors,
  listPatientAppointments,
  listPatientFollowUps,
  requireRoles,
  toAppointmentDto,
  getPointsConfig,
  pointsBalance,
  isRecapSeason,
  reviewYear,
  syncCarePoints,
  todayHealth,
  getSimpleMode,
} from "@docbook/business-logic";
import { SimpleHome } from "./simple-home";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { getTranslator } from "@/lib/i18n/server-t";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { fmtDateTime } from "@/lib/status";
import { greetingFor } from "@/lib/greeting";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { FollowUpCards } from "@/components/engagement/follow-up-cards";
import { FamilyDueCard } from "@/components/engagement/family-due-card";
import { YearPointsStrip } from "@/components/engagement/year-points-strip";
import { TodayHealthCard } from "@/components/engagement/today-health-card";
import { MyDoctorsStrip } from "@/components/engagement/my-doctors-strip";
import { QueuePosition } from "@/components/engagement/queue-position";
import { MomentsCard } from "@/components/engagement/moments-card";
import { WeekCard } from "@/components/engagement/week-view";
import { DailyTipCard } from "@/components/engagement/daily-tip-card";
import { CheckinHomeCard } from "@/components/checkin/checkin-home-card";
import { HUE_TILE, hueAt } from "@/lib/hues";

/** Quick-link tile: icon tile beside the label and hint. */
const TILE_ROW = "uv-tile flex-row items-center gap-3";
const TILE_ICON = "inline-flex size-10 shrink-0 items-center justify-center rounded-xl";

async function PatientHomeContent() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient");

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

  // Plan H1: Simple mode swaps Home for four big buttons.
  if (ctx.roles.includes("PATIENT") && (await getSimpleMode(prisma, ctx.me.user.id).catch(() => null))?.on) {
    return <SimpleHome userId={ctx.me.user.id} name={ctx.me.user.name} />;
  }

  const brand =
    (await loadPlatformBranding()).platformName?.trim() || "Docbook";

  const isPatient = ctx.roles.includes("PATIENT");
  const [myDoctors, followUps, familyDueList, pointsCfg, today] = await Promise.all([
    listMyDoctors(prisma, ctx.me.user.id, 10),
    listPatientFollowUps(prisma, ctx.me.user.id),
    familyDue(prisma, ctx.me.user.id).catch(() => []),
    getPointsConfig(prisma),
    isPatient ? todayHealth(prisma, ctx.me.user.id).catch(() => null) : Promise.resolve(null),
  ]);
  const points = pointsCfg.enabled ? await syncCarePoints(prisma, ctx.me.user.id).then(() => pointsBalance(prisma, ctx.me.user.id)).catch(() => null) : null;

  const upcoming = (await listPatientAppointments(prisma, ctx.me.user.id))
    .map(toAppointmentDto)
    .filter((a) => a.status === "CONFIRMED" || a.status === "HELD")
    .slice(0, 3);

  const quick = [
    {
      href: "/search",
      label: t("patient.findCare"),
      hint: t("patient.findCareHint"),
      icon: Search,
    },
    {
      href: "/patient/health",
      label: t("engage.healthRecord"),
      hint: t("engage.healthTileHint"),
      icon: HeartPulse,
    },
    {
      href: "/patient/medicines",
      label: t("engage.medicines"),
      hint: t("engage.medicinesTileHint"),
      icon: AlarmClock,
    },
    {
      href: "/patient/prescriptions",
      label: t("engage.prescriptions"),
      hint: t("engage.prescriptionsTileHint"),
      icon: FileText,
    },
    {
      href: "/patient/family",
      label: t("patient.members"),
      hint: t("patient.membersHint"),
      icon: Users,
    },
    {
      href: "/patient/children",
      label: "Child health",
      hint: "Growth chart, milestones, vaccines",
      icon: Baby,
    },
    {
      href: "/patient/pregnancy",
      label: "Pregnancy",
      hint: "Week by week, check-ups, kick counter",
      icon: CalendarHeart,
    },
    {
      href: "/patient/cycle",
      label: "Period tracker",
      hint: "Next period, private by default",
      icon: Droplet,
    },
    {
      href: "/patient/vaccines",
      label: t("engage.vaccines"),
      hint: t("engage.vxTileHint"),
      icon: Syringe,
    },
  ] as const;

  return (
    <>
      <PageHeader
        className="uv-fade-up"
        title={greetingFor(ctx.me.user.name, [brand])}
        description={t("patient.homeSupport", {
          brand,
        })}
        actions={
          <Link href="/search" className="uv-btn-primary h-10 max-md:min-h-11">
            {t("patient.findCare")}
          </Link>
        }
      />

      <section className="uv-fade-up-delay flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-base font-semibold">Upcoming appointment</h2>
          <Link
            href="/patient/appointments"
            className="text-sm font-medium text-brand"
          >
            See all
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <EmptyState art="calendar"
            title="No upcoming visits"
            description="Find an approved doctor and book a slot when you are ready."
            action={
              <Link href="/search" className="uv-btn-secondary h-10">
                Find a doctor
              </Link>
            }
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {upcoming.map((a) => (
              <li key={a.id} className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold">
                      {a.doctor.displayName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {fmtDateTime(a.startsAt)}
                    </p>
                    {a.clinicBranch?.name || a.practiceLocation?.name ? (
                      <p className="text-sm text-muted-foreground">
                        {a.clinicBranch?.name ?? a.practiceLocation?.name}
                      </p>
                    ) : null}
                  </div>
                  <StatusBadge status={a.status} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/patient/appointments"
                    className="uv-btn-ghost h-10 max-md:min-h-11"
                  >
                    Manage
                  </Link>
                  {a.status === "CONFIRMED" ? (
                    <Link href={`/patient/check-in/${a.id}`} className="uv-btn-secondary h-10 max-md:min-h-11">
                      {t("engage.ciOpen")}
                    </Link>
                  ) : null}
                  <QueuePosition appointmentId={a.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {today ? <TodayHealthCard data={today} /> : null}
      {isPatient ? <WeekCard /> : null}
      {isPatient ? <CheckinHomeCard userId={ctx.me.user.id} /> : null}
      {isPatient ? <MomentsCard /> : null}
      {isPatient ? <DailyTipCard /> : null}
      <YearPointsStrip year={reviewYear()} showYear={isRecapSeason()} points={points} redeemAt={pointsCfg.redeemPoints} />
      <FamilyDueCard people={familyDueList} />

      <FollowUpCards initial={followUps} />

      <MyDoctorsStrip
        doctors={myDoctors}
        title={t("engage.yourDoctors")}
        hint={t("engage.yourDoctorsHint")}
        bookAgain={t("engage.bookAgain")}
        lastVisitLabel={(date) => t("engage.lastVisit", { date })}
      />

      <section className="uv-fade-up-delay-2 grid grid-cols-2 gap-3">
        {quick.map((item, i) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} className={TILE_ROW}>
              <span className={`${TILE_ICON} ${HUE_TILE[hueAt(i)]}`}>
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-base font-semibold">{item.label}</span>
                <span className="text-xs text-muted-foreground">{item.hint}</span>
              </span>
            </Link>
          );
        })}
        <Link href="/patient/appointments" className={`${TILE_ROW} col-span-2 sm:col-span-1`}>
          <span className={`${TILE_ICON} ${HUE_TILE.teal}`}>
            <CalendarDays className="size-5" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-base font-semibold">{t("patient.visits")}</span>
            <span className="text-xs text-muted-foreground">
              {t("patient.visitsHint")}
            </span>
          </span>
        </Link>
        <Link href="/patient/waitlist" className={`${TILE_ROW} col-span-2 sm:col-span-1`}>
          <span className={`${TILE_ICON} ${HUE_TILE.amber}`}>
            <BellRing className="size-5" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-base font-semibold">Waitlist</span>
            <span className="text-xs text-muted-foreground">
              Alerts when a slot opens
            </span>
          </span>
        </Link>
      </section>
    </>
  );
}

export default function PatientHomePage() {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <PatientHomeContent />
      </Suspense>
    </PageShell>
  );
}
