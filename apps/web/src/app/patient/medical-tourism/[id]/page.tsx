import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, History, Pencil, UserRound } from "lucide-react";
import { prisma } from "@docbook/database";
import { getTourismCase, getTourismFee, getTourismPlan, isTourismCaseOpen, listTourismBookings, listTourismConsents, listTourismInviteLinks, listTourismMembers, listTourismPartnerRequests, listTourismRequests, TOURISM_CONSENT_TEXT_VERSION, TOURISM_PARTNER_TEXT_VERSION, TOURISM_PHONE_TEXT_VERSION, TOURISM_REQUEST_TEXT_VERSION, tourismConsentPresets, tourismPartnerLastDay, tourismRequestLastDay, tourismZones } from "@docbook/business-logic";
import { redirect } from "next/navigation";
import { PatientPage } from "@/components/layout/patient-page";
import { TripActions } from "@/components/tourism/case-actions";
import { CareRequests } from "@/components/tourism/care-requests";
import { TripDetailsCard, TripProgress, TripTimeline } from "@/components/tourism/case-view";
import { FeeCard } from "@/components/tourism/fee-card";
import { SharingCard } from "@/components/tourism/sharing-card";
import { HelpersCard } from "@/components/tourism/helpers-card";
import { TourismCard, TourismNotices, TourismStatusPill } from "@/components/tourism/parts";
import { TravelRequests } from "@/components/tourism/travel-requests";
import { TripBookings } from "@/components/tourism/trip-bookings";
import { TripPlan } from "@/components/tourism/trip-plan";
import { PageHeader } from "@/components/ui/page-header";
import { isImpersonated } from "@/lib/api-auth";
import { formatDateKey } from "@/lib/format-ist";
import { getTranslator } from "@/lib/i18n/server-t";
import { chosenServices, orNotFound, requireTourismUser } from "@/lib/tourism-page";

export const metadata: Metadata = { title: "Trip request", robots: { index: false, follow: false } };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const here = `/patient/medical-tourism/${id}`;
  const ctx = await requireTourismUser(here);
  const userId = ctx.me.user.id;
  const c = await orNotFound(getTourismCase(prisma, userId, id));
  // Staff work at the desk, not on the patient's page.
  if (c.myRole === "COORDINATOR" || c.myRole === "OPS") redirect(`/coordinator/tourism/${id}`);
  const { t, locale } = await getTranslator();
  const own = c.myRole === "PATIENT";
  const open = isTourismCaseOpen(c.status);
  const [members, links, consents] = own
    ? await Promise.all([listTourismMembers(prisma, userId, id), listTourismInviteLinks(prisma, userId, id), listTourismConsents(prisma, userId, id)])
    : [[], [], []];
  // The first three are empty for a helper who may not see health details.
  const [requests, bookings, travel, plan, fee] = await Promise.all([
    listTourismRequests(prisma, userId, id),
    listTourismBookings(prisma, userId, id),
    listTourismPartnerRequests(prisma, userId, id),
    getTourismPlan(prisma, userId, id),
    getTourismFee(prisma, userId, id),
  ]);
  const act = own && !isImpersonated(ctx.session);
  const next = open && c.nextAction ? c.nextAction : null;

  return (
    <>
      <PageHeader
        className="uv-fade-up"
        eyebrow={
          <Link href="/patient/medical-tourism" className="inline-flex items-center gap-1 font-medium text-brand">
            <ArrowLeft className="size-3.5" aria-hidden />
            {t("tourism.title")}
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 break-words">{c.treatmentInterest ?? t("tourism.helpingTitle")}</span>
            <TourismStatusPill status={c.status} t={t} />
          </span>
        }
        description={<span className="tabular-nums">{c.reference}</span>}
        actions={act && open ? <TripActions caseId={c.id} next={c.nextStatuses} resumeTo={c.pausedFromStatus} feeBackPaise={fee?.cancelRefundPaise ?? null} /> : undefined}
      />
      {own ? null : (
        <p className="rounded-2xl bg-hue-sky-soft px-4 py-3 text-sm">{t(c.summary !== null || c.treatmentInterest ? "tourism.memberHealth" : "tourism.memberIntro")}</p>
      )}
      <TripProgress c={c} t={t} />
      {/* The standing texts speak to the patient. */}
      {own || next ? (
        <TourismCard icon={ArrowRight} hue="amber" title={t("tourism.nextStep")}>
          <p className="text-sm break-words whitespace-pre-line">{next ?? t(`tourism.next.${c.status}`)}</p>
          {next && c.nextActionDue ? (
            <p className="text-xs text-muted-foreground tabular-nums">{t("tourism.untilDate", { date: formatDateKey(c.nextActionDue) })}</p>
          ) : null}
        </TourismCard>
      ) : null}
      {own || requests.length ? (
        <CareRequests requests={requests} bookings={bookings} act={act && open} paused={c.status === "PAUSED"} textVersion={TOURISM_REQUEST_TEXT_VERSION} lastDay={tourismRequestLastDay()} />
      ) : null}
      {bookings.length ? <TripBookings bookings={bookings} own={own} act={act} /> : null}
      {travel.length ? (
        <TravelRequests
          requests={travel}
          act={act && open}
          paused={c.status === "PAUSED"}
          needs={c.accessibilityNeeds}
          phone={c.contactPhone}
          textVersion={TOURISM_PARTNER_TEXT_VERSION}
          phoneTextVersion={TOURISM_PHONE_TEXT_VERSION}
          lastDays={Object.fromEntries(travel.flatMap((r) => (r.status === "AWAITING_APPROVAL" && r.dateTo ? [[r.id, tourismPartnerLastDay(r.dateTo)]] : [])))}
        />
      ) : null}
      {own || plan.entries.length ? (
        <div id="trip-plan" className="scroll-mt-24">
          <TripPlan
            caseId={c.id}
            plan={plan}
            canEdit={act && plan.canEdit}
            services={own ? chosenServices(travel) : []}
            zones={act && plan.canEdit ? tourismZones() : []}
            printHref={`${here}/plan`}
          />
        </div>
      ) : null}
      <div className="grid items-start gap-5 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-3">
          <TripDetailsCard
            c={c}
            t={t}
            locale={locale}
            action={
              own && open ? (
                <Link href={`${here}/edit`} className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm max-md:min-h-11">
                  <Pencil className="size-4" aria-hidden />
                  {t("tourism.edit")}
                </Link>
              ) : undefined
            }
          />
          {own ? (
            <div id="share-records" className="scroll-mt-24">
              <div id="share-records" className="scroll-mt-24">
                <SharingCard
                  caseId={c.id}
                  consents={consents}
                  canShare={act && open}
                  presets={tourismConsentPresets()}
                  textVersion={TOURISM_CONSENT_TEXT_VERSION}
                />
              </div>
            </div>
          ) : null}
          <TourismCard icon={History} hue="lavender" title={t("tourism.timeline")}>
            <TripTimeline events={c.events} t={t} mine={own} />
          </TourismCard>
        </div>
        {own ? (
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
            <TourismCard icon={UserRound} hue="teal" title={t("tourism.coordinator")}>
              <p className="text-sm">{c.coordinatorName ?? t("tourism.noCoordinator")}</p>
            </TourismCard>
            {fee ? <FeeCard caseId={c.id} view={fee} act={act} /> : null}
            <div id="trip-helpers" className="scroll-mt-24">
              <HelpersCard caseId={c.id} members={members} links={links} open={act && open} />
            </div>
          </div>
        ) : null}
      </div>
      <TourismNotices t={t} />
    </>
  );
}

export default function TripRequestPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PatientPage>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content params={params} />
      </Suspense>
    </PatientPage>
  );
}
