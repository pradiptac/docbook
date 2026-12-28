import type { ReactNode } from "react";
import { Accessibility, CalendarDays, FileText, Flag, HeartPulse, Languages, Mail, MapPin, MessageSquareText, Phone, Stethoscope, Users } from "lucide-react";
import { TOURISM_CASE_STATUSES, type TourismCaseDto, type TourismEventDto, type TourismEventType, type TourismStatus } from "@docbook/business-logic";
import { isLocale, LOCALE_LABELS, type Locale, type MessageKey } from "@docbook/i18n";
import { Badge } from "@/components/ui/badge";
import { countryName } from "@/lib/countries";
import { formatDateTime } from "@/lib/format-ist";
import { TOURISM_STATUS_LOOK, TourismCard, TourismFacts, TourismStepper, travelWindow } from "./parts";

type T = (key: MessageKey, params?: Record<string, string | number>) => string;

const PATH: TourismStatus[] = TOURISM_CASE_STATUSES.filter((s) => s !== "PAUSED" && s !== "CANCELLED");

export function TripProgress({ c, t }: { c: TourismCaseDto & { events: TourismEventDto[] }; t: T }) {
  let at: TourismStatus = c.status;
  if (c.status === "PAUSED") at = c.pausedFromStatus ?? "SUBMITTED";
  if (c.status === "CANCELLED") {
    // Where it had got to; a paused one goes back one more step.
    const moves = c.events.filter((e) => e.type === "status_changed").map((e) => e.data as { from: TourismStatus; to: TourismStatus });
    at = moves.reverse().find((m) => PATH.includes(m.from))?.from ?? "SUBMITTED";
  }
  return (
    <section className="uv-panel p-4 sm:p-5">
      <TourismStepper steps={PATH} status={c.status} at={at} t={t} />
    </section>
  );
}

export function TripDetailsCard({ c, t, locale, action, staff = false }: { c: TourismCaseDto; t: T; locale: Locale; action?: ReactNode; staff?: boolean }) {
  const none = <span className="text-muted-foreground">{t("tourism.notGiven")}</span>;
  // Members get neither these fields nor a hint that they exist.
  const health = c.treatmentInterest !== null || c.summary !== null || staff || c.myRole === "PATIENT";
  const people = staff || c.myRole === "PATIENT";
  const language = c.preferredLanguage && isLocale(c.preferredLanguage) ? LOCALE_LABELS[c.preferredLanguage].native : c.preferredLanguage;
  return (
    <TourismCard icon={FileText} hue="sky" title={t("tourism.details")} action={action}>
      <TourismFacts
        rows={[
          ...(health ? [{ icon: Stethoscope, label: t("tourism.dTreatment"), value: c.treatmentInterest ?? none, wide: true }] : []),
          { icon: MapPin, label: t("tourism.dCity"), value: c.destinationCity ?? t("tourism.cityUnsure") },
          { icon: CalendarDays, label: t("tourism.dDates"), value: travelWindow(t, c.travelFrom, c.travelTo) ?? none },
          { icon: Users, label: t("tourism.dTravellers"), value: String(c.partySize) },
          { icon: Languages, label: t("tourism.dLanguage"), value: language ?? none },
          { icon: Flag, label: t("tourism.dCountry"), value: countryName(c.homeCountry, locale) ?? none },
          ...(people
            ? [
                { icon: Phone, label: t("tourism.fPhone"), value: c.contactPhone ? <a className="text-brand" href={`tel:${c.contactPhone}`}>{c.contactPhone}</a> : none },
                { icon: Mail, label: t("tourism.fEmail"), value: c.contactEmail ? <a className="break-all text-brand" href={`mailto:${c.contactEmail}`}>{c.contactEmail}</a> : none },
              ]
            : []),
          ...(health
            ? [
                { icon: HeartPulse, label: t("tourism.dHealth"), value: c.summary ?? none, wide: true },
                { icon: Accessibility, label: t("tourism.fNeeds"), value: c.accessibilityNeeds ?? none, wide: true },
              ]
            : []),
          ...(c.closureReason ? [{ icon: MessageSquareText, label: t("tourism.reason"), value: c.closureReason, wide: true }] : []),
        ]}
      />
      {staff ? <p className="text-xs text-muted-foreground">{t("tourism.unverified")}</p> : null}
    </TourismCard>
  );
}

const NOT_THE_TEAM = new Set(["record_opened", "request_asked", "request_declined", "option_sent", "option_changed", "option_withdrawn", "partner_asked", "partner_declined", "partner_quote_sent", "partner_quote_changed", "partner_quote_withdrawn", "partner_progress"]);

/** Newest first. */
export function TripTimeline({ events, t, mine = false }: { events: TourismEventDto[]; t: T; mine?: boolean }) {
  return (
    <ol className="flex flex-col gap-3">
      {[...events].reverse().map((e) => {
        const to = e.type === "status_changed" ? (e.data as { to: TourismStatus }).to : null;
        const look = to ? TOURISM_STATUS_LOOK[to] : null;
        const label = to ? t("tourism.event.status_changed", { status: t(`tourism.status.${to}`) }) : t(`tourism.event.${e.type as TourismEventType}`, { name: e.doctorName ?? t("tourism.consent.aDoctor") });
        // Staff see names, the patient "you" or the team, a helper nobody.
        const who = e.actorUserId !== undefined ? e.actorName : mine ? t(e.byPatient ? "tourism.byYou" : "tourism.byTeam") : null;
        // Done by a helper, a doctor or a provider, not by the team.
        const other = mine && !e.byPatient && (e.type.startsWith("member_") || NOT_THE_TEAM.has(e.type));
        return (
          <li key={e.id} className="flex items-start gap-2.5 text-sm">
            <span className={`mt-1.5 size-2 shrink-0 rounded-full ${look ? "bg-brand" : "bg-border"}`} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5">
                {label}
                {e.visibility === "STAFF" ? <Badge tone="lavender">{t("tourism.staffOnly")}</Badge> : null}
              </span>
              <span className="block text-xs text-muted-foreground tabular-nums">
                {formatDateTime(e.createdAt)}
                {who && !other ? ` · ${who}` : ""}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
