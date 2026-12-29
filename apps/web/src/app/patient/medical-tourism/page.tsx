import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, ChevronRight, Handshake, HeartHandshake, MapPin, Plane, Plus, X } from "lucide-react";
import { prisma } from "@docbook/database";
import {
  getMyTourismPartner,
  getTourismPartnerTypes,
  isTourismCaseOpen,
  isTourismIntakeFull,
  listMyTourismCases,
  listMyTourismInvitations,
  TOURISM_MAX_OPEN_CASES,
  type TourismMyCase,
} from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { PatientPage } from "@/components/layout/patient-page";
import { TripInvitations } from "@/components/tourism/invitations";
import { TourismCard, TourismIntakeFull, TourismNotices, TourismStatusPill, TOURISM_STATUS_LOOK, travelWindow } from "@/components/tourism/parts";
import { PageHeader } from "@/components/ui/page-header";
import { DataList, type DataListRow } from "@/components/ui/data-list/data-list";
import { formatDate, formatDateKey } from "@/lib/format-ist";
import { HUE_TILE } from "@/lib/hues";
import { getTranslator } from "@/lib/i18n/server-t";
import { requireTourismUser } from "@/lib/tourism-page";

export const metadata: Metadata = { title: "Travel for care", robots: { index: false, follow: false } };

const DO: MessageKey[] = ["tourism.do1", "tourism.do2", "tourism.do3"];
const DONT: MessageKey[] = ["tourism.dont1", "tourism.dont2", "tourism.dont3"];

async function Content() {
  const ctx = await requireTourismUser("/patient/medical-tourism");
  const { t } = await getTranslator();
  const userId = ctx.me.user.id;
  const [cases, invitations, business, partnerTypes, intakeFull] = await Promise.all([
    listMyTourismCases(prisma, userId),
    listMyTourismInvitations(prisma, userId),
    getMyTourismPartner(prisma, userId),
    getTourismPartnerTypes(prisma),
    isTourismIntakeFull(prisma),
  ]);
  const own = cases.filter((c) => c.myRole === "PATIENT");
  const helping = cases.filter((c) => c.myRole === "MEMBER");
  const full = own.filter((c) => isTourismCaseOpen(c.status)).length >= TOURISM_MAX_OPEN_CASES;

  const start = (
    <Link href="/patient/medical-tourism/new" className="uv-btn-primary h-10 gap-1.5 px-4 max-md:min-h-11">
      <Plus className="size-4" aria-hidden />
      {t("tourism.start")}
    </Link>
  );

  const row = (c: TourismMyCase): DataListRow => {
    const { hue, icon: Icon } = TOURISM_STATUS_LOOK[c.status];
    const open = isTourismCaseOpen(c.status);
    // The standing texts speak to the patient.
    const step = (open && c.nextAction) || (c.myRole === "PATIENT" ? t(`tourism.next.${c.status}`) : null);
    const due = open ? c.nextActionDue : null;
    const when = travelWindow(t, c.travelFrom, c.travelTo);
    return {
      id: c.id,
      cells: {
        treatment: {
          v: c.treatmentInterest ?? t("tourism.title"),
          node: (
            <Link href={`/patient/medical-tourism/${c.id}`} className="font-medium hover:text-brand">
              {c.treatmentInterest ?? t("tourism.title")}
            </Link>
          ),
        },
        reference: { v: c.reference },
        received: { v: formatDate(c.createdAt), sort: new Date(c.createdAt).getTime() },
        city: { v: c.destinationCity ?? t("tourism.cityUnsure") },
        dates: { v: when, sort: c.travelFrom ?? c.travelTo },
        status: { v: t(`tourism.status.${c.status}`), node: <TourismStatusPill status={c.status} t={t} /> },
        next: { v: step ? `${step}${due ? ` (${t("tourism.untilDate", { date: formatDateKey(due) })})` : ""}` : null },
      },
      card: (
        <Link href={`/patient/medical-tourism/${c.id}`} className="uv-panel flex h-full items-start gap-3 p-4 transition-shadow hover:shadow-med">
          <span className={`inline-flex size-11 shrink-0 items-center justify-center rounded-2xl ${HUE_TILE[hue]}`}>
            <Icon className="size-5" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="min-w-0 text-base font-semibold break-words">{c.treatmentInterest ?? t("tourism.title")}</span>
              <TourismStatusPill status={c.status} t={t} />
            </span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
              <span>{c.reference}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3" aria-hidden />
                {c.destinationCity ?? t("tourism.cityUnsure")}
              </span>
              <span>{when ?? t("tourism.received", { date: formatDate(c.createdAt) })}</span>
            </span>
            {step ? (
              <span className="flex items-start gap-1.5 text-sm">
                <ArrowRight className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                <span className="min-w-0 break-words">
                  {step}
                  {due ? ` (${t("tourism.untilDate", { date: formatDateKey(due) })})` : ""}
                </span>
              </span>
            ) : null}
          </span>
          <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      ),
    };
  };
  const columns = [
    { id: "treatment", header: t("tourism.dTreatment") },
    { id: "reference", header: t("tourism.req.reference") },
    { id: "received", header: t("table.colReceived") },
    { id: "city", header: t("tourism.dCity") },
    { id: "dates", header: t("tourism.dDates") },
    { id: "status", header: t("table.colStatus") },
    { id: "next", header: t("tourism.nextStep") },
  ];

  return (
    <>
      <PageHeader className="uv-fade-up" title={t("tourism.title")} description={t("tourism.intro")} actions={own.length && !full && !intakeFull ? start : undefined} />
      {intakeFull && !full ? <TourismIntakeFull t={t} /> : null}
      {invitations.length ? <TripInvitations invitations={invitations} /> : null}
      {own.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="trip-own">
          <h2 id="trip-own" className="text-base font-semibold">
            {t("tourism.yourRequests")}
          </h2>
          <DataList listId="patient-trips" label={t("tourism.yourRequests")} cardsClassName="grid gap-3 lg:grid-cols-2" columns={columns} rows={own.map(row)} />
          {full ? <p className="text-sm text-muted-foreground">{t("tourism.eTooManyCases")}</p> : null}
        </section>
      ) : null}
      {helping.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="trip-helping">
          <h2 id="trip-helping" className="flex items-center gap-2 text-base font-semibold">
            <HeartHandshake className="size-4 text-hue-rose" aria-hidden />
            {t("tourism.helping")}
          </h2>
          <DataList listId="patient-trips-helping" label={t("tourism.helping")} cardsClassName="grid gap-3 lg:grid-cols-2" columns={columns} rows={helping.map(row)} />
        </section>
      ) : null}
      <TourismCard icon={Plane} hue="sky" title={t(own.length ? "tourism.about" : "tourism.emptyTitle")} hint={own.length ? undefined : t("tourism.emptyHint")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">{t("tourism.weDo")}</h3>
            <ul className="flex flex-col gap-2">
              {DO.map((k) => (
                <li key={k} className="flex items-start gap-2.5 text-sm">
                  <span className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full ${HUE_TILE.mint}`}>
                    <Check className="size-3.5" aria-hidden />
                  </span>
                  <span className="pt-0.5">{t(k)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">{t("tourism.weDont")}</h3>
            <ul className="flex flex-col gap-2">
              {DONT.map((k) => (
                <li key={k} className="flex items-start gap-2.5 text-sm">
                  <span className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full ${HUE_TILE.rose}`}>
                    <X className="size-3.5" aria-hidden />
                  </span>
                  <span className="pt-0.5">{t(k)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        {own.length || intakeFull ? null : <div className="flex">{start}</div>}
      </TourismCard>
      <TourismNotices t={t} />
      {business || partnerTypes.length ? (
        <TourismCard
          icon={Handshake}
          hue="amber"
          title={t(business ? "tourism.partner.bizTitle" : "tourism.partner.applyTitle")}
          hint={business ? undefined : t("tourism.partner.applyHint")}
          className="sm:flex-row sm:items-center sm:justify-between"
        >
          <Link href="/partner/tourism/business" className="uv-btn-secondary h-9 w-fit shrink-0 gap-1.5 px-3.5 text-sm max-md:min-h-11">
            {t(business ? "tourism.partner.navBusiness" : "tourism.partner.apply")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </TourismCard>
      ) : null}
    </>
  );
}

export default function MedicalTourismPage() {
  return (
    <PatientPage>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </PatientPage>
  );
}
