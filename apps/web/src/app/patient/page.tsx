import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  AlarmClock,
  BellRing,
  HeartPulse,
  CalendarDays,
  ChevronRight,
  Clock,
  FileText,
  FlaskConical,
  ShieldPlus,
  Plane,
  Syringe,
  Baby,
  CalendarHeart,
  Droplet,
  Scale,
  Search,
  Thermometer,
  Users,
  Wind,
  type LucideIcon,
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
  getTourismConfig,
  pointsBalance,
  isRecapSeason,
  reviewYear,
  syncCarePoints,
  todayHealth,
  getSimpleMode,
  listVitals,
  VITAL_TYPES,
  type VitalDto,
  type VitalType,
} from "@docbook/business-logic";
import { SimpleHome } from "./simple-home";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { getTranslator } from "@/lib/i18n/server-t";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { fmtDate, fmtTime } from "@/lib/status";
import { ProfileAvatar } from "@/components/profile/profile-parts";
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
import { HUE_TILE, hueAt, type Hue } from "@/lib/hues";
import { visitIsOver } from "@/lib/visit-time";

/** Quick-link tile: icon tile beside the label and hint. */
const TILE_ROW = "uv-tile flex-row items-center gap-3";
const TILE_ICON = "inline-flex size-10 shrink-0 items-center justify-center rounded-xl";

/** Health overview: latest own reading per vital, in this order. */
const VITAL_CARDS: { type: VitalType; icon: LucideIcon; hue: Hue }[] = [
  { type: "bp", icon: HeartPulse, hue: "rose" },
  { type: "sugar", icon: Droplet, hue: "amber" },
  { type: "pulse", icon: Activity, hue: "peach" },
  { type: "weight", icon: Scale, hue: "sky" },
  { type: "spo2", icon: Wind, hue: "lavender" },
  { type: "temp", icon: Thermometer, hue: "mint" },
];

function vitalValue(v: VitalDto): string {
  if (v.type === "bp") return v.value2 != null ? `${Math.round(v.value)}/${Math.round(v.value2)}` : `${Math.round(v.value)}`;
  return String(Math.round(v.value * 10) / 10);
}

function initialsOf(name: string): string {
  return (
    name
      .replace(/^dr\.?\s+/i, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "D"
  );
}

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
    (await loadPlatformBranding()).platformName?.trim() || "DoctorX";

  const isPatient = ctx.roles.includes("PATIENT");
  const [myDoctors, followUps, familyDueList, pointsCfg, tourismOn, today] = await Promise.all([
    listMyDoctors(prisma, ctx.me.user.id, 10),
    listPatientFollowUps(prisma, ctx.me.user.id),
    familyDue(prisma, ctx.me.user.id).catch(() => []),
    getPointsConfig(prisma),
    getTourismConfig(prisma).then((c) => c.enabled).catch(() => false),
    isPatient ? todayHealth(prisma, ctx.me.user.id).catch(() => null) : Promise.resolve(null),
  ]);
  const points = pointsCfg.enabled ? await syncCarePoints(prisma, ctx.me.user.id).then(() => pointsBalance(prisma, ctx.me.user.id)).catch(() => null) : null;

  const upcoming = (await listPatientAppointments(prisma, ctx.me.user.id))
    .map(toAppointmentDto)
    .filter((a) => (a.status === "CONFIRMED" || a.status === "HELD") && !visitIsOver(a))
    .slice(0, 3);

  // Health overview from the patient's own latest readings; no reading, no tile.
  const [vitals, doctorRows] = await Promise.all([
    isPatient
      ? listVitals(prisma, ctx.me.user.id, { familyMemberId: null, limitPerType: 1 }).catch(() => [] as VitalDto[])
      : Promise.resolve([] as VitalDto[]),
    upcoming.length
      ? prisma.doctorProfile
          .findMany({
            where: { id: { in: [...new Set(upcoming.map((a) => a.doctor.id))] } },
            select: {
              id: true,
              slug: true,
              photoObjectKey: true,
              specialities: { select: { speciality: { select: { name: true } } }, take: 1 },
            },
          })
          .catch(() => [])
      : Promise.resolve([]),
  ]);
  const overview = VITAL_CARDS.flatMap((c) => {
    const v = vitals.find((x) => x.type === c.type);
    return v ? [{ ...c, v }] : [];
  }).slice(0, 4);
  const doctorInfo = new Map(
    doctorRows.map((d) => [
      d.id,
      {
        photoUrl: d.photoObjectKey ? `/api/v1/doctors/${encodeURIComponent(d.slug)}/photo` : null,
        speciality: d.specialities[0]?.speciality.name ?? null,
      },
    ]),
  );

  const actions = [
    { href: "/search", label: "Find doctors", icon: Search, hue: "teal" },
    { href: "/patient/lab-tests", label: "Lab tests", icon: FlaskConical, hue: "sky" },
    { href: "/patient/medicines", label: t("engage.medicines"), icon: AlarmClock, hue: "lavender" },
    { href: "/patient/prescriptions", label: t("engage.prescriptions"), icon: FileText, hue: "amber" },
    { href: "/patient/health", label: t("engage.healthRecord"), icon: HeartPulse, hue: "mint" },
    { href: "/patient/emergency", label: "Emergency card", icon: ShieldPlus, hue: "peach" },
  ] as const;

  const quick = [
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
    ...(tourismOn
      ? [{ href: "/patient/medical-tourism", label: t("tourism.nav"), hint: t("tourism.homeHint"), icon: Plane }]
      : []),
  ];

  return (
    <>
      <PageHeader
        className="uv-fade-up sm:items-center"
        title={greetingFor(ctx.me.user.name, [brand])}
        description={t("patient.homeSupport", {
          brand,
        })}
        actions={
          <form action="/search" role="search" className="db-search-pill w-full sm:w-80 md:hidden">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="search"
              name="q"
              aria-label={t("patient.findCare")}
              placeholder="Search doctors, specialities"
              autoComplete="off"
            />
          </form>
        }
      />

      {overview.length ? (
        <section className="uv-fade-up-delay flex flex-col gap-3" aria-labelledby="home-overview">
          <div className="flex items-end justify-between gap-3">
            <h2 id="home-overview" className="text-base font-semibold">
              Health overview
            </h2>
            <Link href="/patient/health" className="text-sm font-medium text-brand">
              View all
            </Link>
          </div>
          <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
            {overview.map(({ type, icon: Icon, hue, v }) => (
              <li key={type}>
                <Link href="/patient/health" className="uv-panel flex h-full items-center gap-3 p-4 transition-shadow hover:shadow-med">
                  <span className={`inline-flex size-11 shrink-0 items-center justify-center rounded-2xl ${HUE_TILE[hue]}`}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-xs font-medium text-muted-foreground">{VITAL_TYPES[type].label}</span>
                    <span className="flex items-baseline gap-1">
                      <span className="text-xl leading-7 font-semibold tabular-nums">{vitalValue(v)}</span>
                      <span className="text-xs text-muted-foreground">{VITAL_TYPES[type].unit}</span>
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">{fmtDate(v.takenAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="uv-fade-up-delay grid gap-5 lg:grid-cols-5">
        <section className="flex min-w-0 flex-col gap-3 lg:col-span-3" aria-labelledby="home-upcoming">
          <div className="flex items-end justify-between gap-3">
            <h2 id="home-upcoming" className="text-base font-semibold">Upcoming appointment</h2>
            <Link
              href="/patient/appointments"
              className="text-sm font-medium text-brand"
            >
              See all
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState art="calendar"
              className="flex-1"
              title="No upcoming visits"
              description="Find an approved doctor and book a slot when you are ready."
              action={
                <Link href="/search" className="uv-btn-primary h-10">
                  Find a doctor
                </Link>
              }
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {upcoming.map((a, i) => {
                const info = doctorInfo.get(a.doctor.id);
                if (i > 0) {
                  // Later visits: one compact row each.
                  return (
                    <li key={a.id} className="uv-panel flex flex-col gap-2 px-4 py-3">
                      <Link href="/patient/appointments" className="flex items-center gap-3">
                        <span className="[&>*]:size-10! [&>*]:rounded-xl! [&>*]:text-sm!">
                          <ProfileAvatar initials={initialsOf(a.doctor.displayName ?? "")} photoUrl={info?.photoUrl} square />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-semibold">{a.doctor.displayName ?? "Doctor"}</span>
                          <span className="truncate text-xs text-muted-foreground tabular-nums">
                            {fmtDate(a.startsAt)} · {fmtTime(a.startsAt)}
                            {a.clinicBranch?.name || a.practiceLocation?.name ? ` · ${a.clinicBranch?.name ?? a.practiceLocation?.name}` : ""}
                          </span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      </Link>
                      <QueuePosition appointmentId={a.id} />
                    </li>
                  );
                }
                return (
                  <li key={a.id} className="uv-panel flex flex-col gap-4 p-4 sm:p-5">
                    <div className="flex items-center gap-3.5">
                      <span className="[&>*]:size-14! [&>*]:text-lg!">
                        <ProfileAvatar initials={initialsOf(a.doctor.displayName ?? "")} photoUrl={info?.photoUrl} square />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-semibold">
                          {a.doctor.displayName ?? "Doctor"}
                        </p>
                        {info?.speciality ? (
                          <p className="truncate text-sm text-muted-foreground">{info.speciality}</p>
                        ) : null}
                        {a.clinicBranch?.name || a.practiceLocation?.name ? (
                          <p className="truncate text-xs text-muted-foreground">
                            {a.clinicBranch?.name ?? a.practiceLocation?.name}
                          </p>
                        ) : null}
                      </div>
                      <StatusBadge status={a.status} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-soft px-3 text-[13px] font-medium text-brand-ink tabular-nums">
                        <CalendarDays className="size-3.5" aria-hidden />
                        {fmtDate(a.startsAt)}
                      </span>
                      <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-soft px-3 text-[13px] font-medium text-brand-ink tabular-nums">
                        <Clock className="size-3.5" aria-hidden />
                        {fmtTime(a.startsAt)}
                      </span>
                      <span className="ms-auto flex flex-wrap items-center gap-2">
                        <QueuePosition appointmentId={a.id} />
                        {a.status === "CONFIRMED" ? (
                          <Link href={`/patient/check-in/${a.id}`} className="uv-btn-secondary h-9 max-md:min-h-11">
                            {t("engage.ciOpen")}
                          </Link>
                        ) : null}
                        <Link
                          href="/patient/appointments"
                          className="uv-btn-primary h-9 max-md:min-h-11"
                        >
                          Manage
                        </Link>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="flex min-w-0 flex-col gap-3 lg:col-span-2" aria-labelledby="home-actions">
          <h2 id="home-actions" className="text-base font-semibold">Quick actions</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
            {actions.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="uv-panel flex h-full min-h-16 items-center gap-3 p-3 transition-shadow hover:shadow-med"
                  >
                    <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-2xl ${HUE_TILE[item.hue]}`}>
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 text-sm leading-5 font-medium">{item.label}</span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground max-sm:hidden" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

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

      <section className="uv-fade-up-delay-2 grid grid-cols-2 gap-3 lg:grid-cols-3">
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
