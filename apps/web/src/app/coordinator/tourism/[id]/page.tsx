import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileLock2, Flag, HeartHandshake, History } from "lucide-react";
import { prisma } from "@docbook/database";
import { canRequestTourismCare, getTourismCase, getTourismFee, getTourismPlan, isTourismCaseOpen, listTourismBookings, listTourismConsentStatus, listTourismCoordinators, listTourismMembers, listTourismNotes, listTourismPartnerRequests, listTourismRequests, tourismZones } from "@docbook/business-logic";
import { InitialsAvatar } from "@/components/dashboard/home-parts";
import type { MessageKey } from "@docbook/i18n";
import { ConsentStateBadge, RecipientIcon } from "@/components/tourism/consent-parts";
import { TripDetailsCard, TripProgress, TripTimeline } from "@/components/tourism/case-view";
import { CoordinatorCard, NextStepCard, NotesCard, StatusCard } from "@/components/tourism/desk-case";
import { DeskRequests } from "@/components/tourism/desk-requests";
import { DeskFeeCard } from "@/components/tourism/fee-card";
import { DeskTravelRequests } from "@/components/tourism/desk-travel";
import { TripBookings } from "@/components/tourism/trip-bookings";
import { TripPlan } from "@/components/tourism/trip-plan";
import { TourismCard, TourismStatusPill } from "@/components/tourism/parts";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format-ist";
import { getTranslator } from "@/lib/i18n/server-t";
import { chosenServices, orNotFound, requireTourismUser } from "@/lib/tourism-page";

export const metadata: Metadata = { title: "Trip case" };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireTourismUser(`/coordinator/tourism/${id}`);
  const userId = ctx.me.user.id;
  // First: it refuses anyone who is not staff on this case, its own patient too.
  const notes = await orNotFound(listTourismNotes(prisma, userId, id));
  const [c, members, consents, requests, bookings, travel, plan, fee] = await orNotFound(
    Promise.all([
      getTourismCase(prisma, userId, id),
      listTourismMembers(prisma, userId, id),
      listTourismConsentStatus(prisma, userId, id),
      listTourismRequests(prisma, userId, id),
      listTourismBookings(prisma, userId, id),
      listTourismPartnerRequests(prisma, userId, id),
      getTourismPlan(prisma, userId, id),
      getTourismFee(prisma, userId, id),
    ]),
  );
  const people = c.canAssign ? (await listTourismCoordinators(prisma, userId)).filter((p) => p.id !== c.patientUserId) : null;
  const { t, locale } = await getTranslator();
  const open = isTourismCaseOpen(c.status);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-3">
        <Link href="/coordinator/tourism" className="inline-flex w-fit items-center gap-1 text-xs font-medium text-brand">
          <ArrowLeft className="size-3.5" aria-hidden />
          {t("tourism.deskNav")}
        </Link>
        <div className="flex items-center gap-3.5">
          <InitialsAvatar name={c.patientName} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl leading-8 font-semibold break-words text-heading">{c.patientName}</h1>
            <p className="text-sm text-muted-foreground tabular-nums">
              {c.reference} · {t("tourism.received", { date: formatDate(c.createdAt) })}
            </p>
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <TourismStatusPill status={c.status} t={t} />
              {c.urgent ? (
                <Badge tone="danger" className="h-6">
                  <Flag aria-hidden />
                  {t("tourism.view.urgent")}
                </Badge>
              ) : null}
              {c.needsReassignment ? (
                <Badge tone="warning" className="h-6">
                  {t("tourism.needsReassignment")}
                </Badge>
              ) : null}
            </p>
          </div>
        </div>
      </div>
      <TripProgress c={c} t={t} />
      <div className="grid items-start gap-5 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-3">
          <TripDetailsCard c={c} t={t} locale={locale} staff />
          {open || requests.length ? (
            <DeskRequests
              caseId={c.id}
              requests={requests}
              canWrite={canRequestTourismCare(c.status)}
              treatment={c.treatmentInterest ?? ""}
              hasDates={Boolean(c.travelFrom || c.travelTo)}
              hasLanguage={Boolean(c.preferredLanguage)}
            />
          ) : null}
          {open || travel.length ? (
            <DeskTravelRequests
              caseId={c.id}
              requests={travel}
              canWrite={canRequestTourismCare(c.status)}
              start={{ dateFrom: c.travelFrom, dateTo: c.travelTo, travellers: c.partySize, language: c.preferredLanguage }}
            />
          ) : null}
          {open || plan.entries.length ? (
            <TripPlan caseId={c.id} plan={plan} canEdit={plan.canEdit} services={chosenServices(travel)} zones={plan.canEdit ? tourismZones() : []} printHref={`/coordinator/tourism/${c.id}/plan`} />
          ) : null}
          <NotesCard caseId={c.id} notes={notes} open={open} />
          <TourismCard icon={History} hue="lavender" title={t("tourism.timeline")}>
            <TripTimeline events={c.events} t={t} />
          </TourismCard>
        </div>
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          {open ? <StatusCard caseId={c.id} next={c.nextStatuses} pausedFrom={c.pausedFromStatus} feeBackPaise={fee?.cancelRefundPaise ?? null} /> : null}
          <NextStepCard key={`${c.nextAction}|${c.nextActionDue}|${c.urgent}`} caseId={c.id} nextAction={c.nextAction} due={c.nextActionDue} urgent={c.urgent === true} open={open} />
          {fee ? <DeskFeeCard view={fee} /> : null}
          <CoordinatorCard key={c.coordinatorUserId ?? "none"} caseId={c.id} current={c.coordinatorUserId ?? null} name={c.coordinatorName} people={open ? people : null} />
          {open || bookings.length ? <TripBookings bookings={bookings} /> : null}
          <TourismCard icon={HeartHandshake} hue="rose" title={t("tourism.helpersStaff")}>
            {members.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {members.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="min-w-0 flex-1 truncate font-medium">{m.name}</span>
                    <span className="text-xs text-muted-foreground">{t(`tourism.role.${m.role}`)}</span>
                    <Badge tone={m.state === "ACCEPTED" ? "success" : "muted"}>{t(`tourism.member.${m.state}`)}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t("tourism.noHelpers")}</p>
            )}
          </TourismCard>
          <TourismCard icon={FileLock2} hue="sky" title={t("tourism.consent.staffTitle")} hint={t("tourism.consent.staffHint")}>
            {consents.length ? (
              <ul className="flex flex-col gap-3">
                {consents.map((g) => (
                  <li key={g.id} className="flex items-start gap-2.5 text-sm">
                    <RecipientIcon kind={g.recipientKind} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium break-words">{g.recipientName}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {t(`tourism.consent.purpose.${g.purpose}` as MessageKey)} · {t("tourism.consent.count", { count: g.recordCount })} · {t("tourism.untilDate", { date: formatDate(g.expiresAt) })}
                      </p>
                    </div>
                    <ConsentStateBadge state={g.state} t={t} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t("tourism.consent.staffNone")}</p>
            )}
          </TourismCard>
        </div>
      </div>
    </>
  );
}

export default function CoordinatorCasePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
      <Content params={params} />
    </Suspense>
  );
}
