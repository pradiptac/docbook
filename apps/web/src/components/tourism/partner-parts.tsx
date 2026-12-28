import type { ReactNode } from "react";
import {
  Accessibility,
  Ban,
  BedDouble,
  CalendarClock,
  CalendarDays,
  Car,
  CircleCheck,
  CircleMinus,
  CirclePlus,
  Clock,
  Hash,
  HeartHandshake,
  Languages,
  LoaderCircle,
  MapPin,
  MessageSquareText,
  NotebookPen,
  PlaneTakeoff,
  ReceiptText,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { TourismPartnerRequestDto, TourismPartnerText, TourismQuoteDto } from "@docbook/business-logic";
import type { TourismPartnerProgress, TourismPartnerStatus, TourismPartnerType } from "@docbook/database";
import { isLocale, LOCALE_LABELS } from "@docbook/i18n";
import { rupees } from "@/components/offers/money";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDateKey } from "@/lib/format-ist";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { TourismFacts, travelWindow } from "./parts";
import { OptionRow, RequestStatusPill, type T } from "./request-parts";

export const PARTNER_LOOK: Record<TourismPartnerType, { icon: LucideIcon; hue: Hue }> = {
  TRAVEL_AGENT: { icon: PlaneTakeoff, hue: "sky" },
  HOTEL: { icon: BedDouble, hue: "lavender" },
  TRANSPORT: { icon: Car, hue: "amber" },
  LOCAL_HELPER: { icon: HeartHandshake, hue: "rose" },
  INTERPRETER: { icon: Languages, hue: "mint" },
};

export function PartnerIcon({ type }: { type: TourismPartnerType }) {
  const { icon: Icon, hue } = PARTNER_LOOK[type];
  return (
    <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-xl", HUE_TILE[hue])}>
      <Icon className="size-4.5" aria-hidden />
    </span>
  );
}

/** Icon, name, then what they do and where. */
export function PartnerHead({ type, name, city, t, children }: { type: TourismPartnerType; name: string | null; city?: string | null; t: T; children?: ReactNode }) {
  const kind = t(`tourism.partner.type.${type}`);
  return (
    <div className="flex min-w-0 flex-wrap items-start gap-3">
      <PartnerIcon type={type} />
      <div className="min-w-0 flex-1 basis-40">
        <h3 className="text-sm font-semibold break-words">{name ?? kind}</h3>
        <p className="text-xs text-muted-foreground">{[name ? kind : null, city].filter(Boolean).join(" · ")}</p>
      </div>
      {children}
    </div>
  );
}

const PROGRESS: Record<TourismPartnerProgress, { icon: LucideIcon; hue: Hue }> = {
  CONFIRMED: { icon: CircleCheck, hue: "teal" },
  IN_PROGRESS: { icon: LoaderCircle, hue: "sky" },
  DONE: { icon: CircleCheck, hue: "mint" },
  CANNOT: { icon: Ban, hue: "rose" },
};

const pill = "inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap";

/** What the partner says once chosen, or else where the request stands. */
export function PartnerStatusPill({ r, t, asPartner = false }: { r: Pick<TourismPartnerRequestDto, "status" | "progress"> & { visible?: boolean }; t: T; asPartner?: boolean }) {
  if (r.status === "CHOSEN" && r.progress) {
    const { icon: Icon, hue } = PROGRESS[r.progress];
    return (
      <span className={cn(pill, HUE_TILE[hue])}>
        <Icon className="size-3.5" aria-hidden />
        {t(`tourism.partner.progress.${r.progress}`)}
      </span>
    );
  }
  const waiting = ["SENT", "QUESTION", "QUOTE"].includes(r.status);
  const label =
    waiting && r.visible === false
      ? t("tourism.req.status.over")
      : r.status === "QUOTE"
        ? t(asPartner ? "tourism.partner.quoteSent" : "tourism.partner.quoteReceived")
        : r.status === "QUESTION" && asPartner
          ? t("tourism.req.status.asked")
          : undefined;
  return <RequestStatusPill status={r.status === "QUOTE" ? "OPTION" : r.status} label={label} t={t} />;
}

const STATE: Record<TourismPartnerStatus, { icon: LucideIcon; hue: Hue }> = {
  DRAFT: { icon: NotebookPen, hue: "sky" },
  SUBMITTED: { icon: Clock, hue: "amber" },
  APPROVED: { icon: CircleCheck, hue: "mint" },
  REFUSED: { icon: Ban, hue: "rose" },
  SUSPENDED: { icon: Ban, hue: "rose" },
};

export function PartnerStatePill({ status, t }: { status: TourismPartnerStatus; t: T }) {
  const { icon: Icon, hue } = STATE[status];
  return (
    <span className={cn(pill, HUE_TILE[hue])}>
      <Icon className="size-3.5" aria-hidden />
      {t(`tourism.partner.state.${status}`)}
    </span>
  );
}

export const languageNames = (codes: string[]) => codes.map((c) => (isLocale(c) ? LOCALE_LABELS[c].native : c)).join(", ");

/** Exactly what the partner gets: the patient sees the same rows first. */
export function PartnerText({ text, t, skipService = false }: { text: TourismPartnerText; t: T; skipService?: boolean }) {
  const dates = travelWindow(t, text.dateFrom, text.dateTo);
  return (
    <TourismFacts
      rows={[
        ...(skipService ? [] : [{ icon: PARTNER_LOOK[text.service].icon, label: t("tourism.partner.service"), value: t(`tourism.partner.type.${text.service}`) }]),
        ...(text.city ? [{ icon: MapPin, label: t("tourism.dCity"), value: text.city }] : []),
        ...(dates ? [{ icon: CalendarDays, label: t("tourism.dDates"), value: dates }] : []),
        ...(text.travellers ? [{ icon: UsersRound, label: t("tourism.dTravellers"), value: text.travellers }] : []),
        ...(text.language ? [{ icon: Languages, label: t("tourism.dLanguage"), value: languageNames([text.language]) }] : []),
        { icon: Hash, label: t("tourism.req.reference"), value: text.reference },
        ...(text.message ? [{ icon: MessageSquareText, label: t("tourism.req.message"), value: text.message, wide: true }] : []),
        ...(text.accessibilityNeeds ? [{ icon: Accessibility, label: t("tourism.fNeeds"), value: text.accessibilityNeeds, wide: true }] : []),
      ]}
    />
  );
}

/** Always the same rows in the same order, so that cards line up. */
export function quoteRows(q: TourismQuoteDto, t: T) {
  const none = <span className="text-muted-foreground">{t("tourism.notGiven")}</span>;
  return [
    { icon: CalendarDays, hue: "text-hue-sky", label: t("tourism.dDates"), value: travelWindow(t, q.dateFrom, q.dateTo) },
    { icon: CirclePlus, hue: "text-hue-mint", label: t("tourism.req.included"), value: q.included ?? none },
    { icon: CircleMinus, hue: "text-hue-rose", label: t("tourism.req.notIncluded"), value: q.notIncluded ?? none },
    { icon: ReceiptText, hue: "text-hue-peach", label: t("tourism.partner.cancellation"), value: q.cancellation ?? none },
    {
      icon: CalendarClock,
      hue: "text-hue-amber",
      label: t("tourism.req.validUntil"),
      value: (
        <span className="inline-flex flex-wrap items-center gap-2">
          {formatDateKey(q.validUntil)}
          {q.expired ? <Badge tone="warning">{t("tourism.req.expired")}</Badge> : null}
        </span>
      ),
    },
  ];
}

export function QuoteTotal({ quote, t }: { quote: TourismQuoteDto; t: T }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{t("tourism.partner.total")}</p>
      <p className="text-lg leading-7 font-semibold text-heading tabular-nums">{rupees(quote.totalPaise)}</p>
    </div>
  );
}

export function QuoteDetails({ quote, t }: { quote: TourismQuoteDto; t: T }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {quoteRows(quote, t).map((row) => (
        <OptionRow key={row.label} row={row} />
      ))}
    </div>
  );
}

/** What the partner recorded after being chosen. */
export function PartnerProgressFacts({ r, t }: { r: { bookingReference: string | null; cannotReason: string | null; progressAt?: string | null }; t: T }) {
  if (!r.bookingReference && !r.cannotReason) return null;
  return (
    <TourismFacts
      rows={[
        ...(r.bookingReference ? [{ icon: Hash, label: t("tourism.partner.bookingRef"), value: r.bookingReference }] : []),
        ...(r.cannotReason ? [{ icon: MessageSquareText, label: t("tourism.reason"), value: r.cannotReason, wide: true }] : []),
        ...(r.progressAt ? [{ icon: Clock, label: t("tourism.plan.date"), value: formatDate(r.progressAt) }] : []),
      ]}
    />
  );
}
