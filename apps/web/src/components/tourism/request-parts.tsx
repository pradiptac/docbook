import type { ReactNode } from "react";
import {
  Ban,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CircleCheck,
  CircleHelp,
  CircleMinus,
  CirclePlus,
  CircleX,
  Clock,
  FlaskConical,
  Hash,
  IndianRupee,
  Languages,
  MessageSquareText,
  NotebookPen,
  Stethoscope,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import type { TourismLinkedBooking, TourismOptionDto, TourismProviderKind, TourismQuestionDto, TourismRequestDto } from "@docbook/business-logic";
import { isLocale, LOCALE_LABELS, type MessageKey } from "@docbook/i18n";
import { LabStatusPill } from "@/components/labs/lab-ui";
import { rupees } from "@/components/offers/money";
import { Badge } from "@/components/ui/badge";
import { formatDateKey } from "@/lib/format-ist";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { TourismFacts, travelWindow } from "./parts";

export type T = (key: MessageKey, params?: Record<string, string | number>) => string;

const KIND: Record<TourismProviderKind, { icon: LucideIcon; hue: Hue; label: MessageKey }> = {
  DOCTOR: { icon: Stethoscope, hue: "teal", label: "tourism.req.doctor" },
  CLINIC: { icon: Building2, hue: "lavender", label: "tourism.req.clinic" },
  LAB: { icon: FlaskConical, hue: "peach", label: "tourism.req.lab" },
};
export const PROVIDER_KINDS = Object.keys(KIND) as TourismProviderKind[];
export const providerKindLabel = (kind: TourismProviderKind) => KIND[kind].label;

export function ProviderIcon({ kind }: { kind: TourismProviderKind }) {
  const { icon: Icon, hue } = KIND[kind];
  return (
    <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-xl", HUE_TILE[hue])}>
      <Icon className="size-4.5" aria-hidden />
    </span>
  );
}

/** Icon, name, then kind and city. */
export function ProviderHead({ kind, name, city, t, children }: { kind: TourismProviderKind; name: string; city?: string | null; t: T; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <ProviderIcon kind={kind} />
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-semibold break-words">{name}</h3>
        <p className="text-xs text-muted-foreground">{[t(KIND[kind].label), city].filter(Boolean).join(" · ")}</p>
      </div>
      {children}
    </div>
  );
}

const STATUS: Record<TourismRequestDto["status"], { hue: Hue | null; icon: LucideIcon }> = {
  AWAITING_APPROVAL: { hue: "amber", icon: Clock },
  SENT: { hue: "sky", icon: Clock },
  QUESTION: { hue: "peach", icon: CircleHelp },
  OPTION: { hue: "lavender", icon: IndianRupee },
  CHOSEN: { hue: "mint", icon: CircleCheck },
  NOT_CHOSEN: { hue: null, icon: CircleX },
  REFUSED: { hue: null, icon: Ban },
  DECLINED: { hue: null, icon: Ban },
  WITHDRAWN: { hue: null, icon: Undo2 },
  CLOSED: { hue: null, icon: CircleX },
};

export function RequestStatusPill({ status, label, t }: { status: TourismRequestDto["status"]; label?: string; t: T }) {
  const { hue, icon: Icon } = STATUS[status];
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap", hue ? HUE_TILE[hue] : "bg-muted text-muted-foreground")}>
      <Icon className="size-3.5" aria-hidden />
      {label ?? t(`tourism.req.status.${status}`)}
    </span>
  );
}

/** Exactly what the provider gets: the patient sees the same rows. */
export function RequestText({ text, t }: { text: Pick<TourismRequestDto, "reference" | "treatment" | "message" | "travelFrom" | "travelTo" | "preferredLanguage">; t: T }) {
  const dates = travelWindow(t, text.travelFrom, text.travelTo);
  const language = text.preferredLanguage;
  return (
    <TourismFacts
      rows={[
        ...(text.treatment ? [{ icon: Stethoscope, label: t("tourism.req.service"), value: text.treatment, wide: true }] : []),
        ...(text.message ? [{ icon: MessageSquareText, label: t("tourism.req.message"), value: text.message, wide: true }] : []),
        ...(dates ? [{ icon: CalendarDays, label: t("tourism.dDates"), value: dates }] : []),
        ...(language ? [{ icon: Languages, label: t("tourism.dLanguage"), value: isLocale(language) ? LOCALE_LABELS[language].native : language }] : []),
        { icon: Hash, label: t("tourism.req.reference"), value: text.reference },
      ]}
    />
  );
}

export const priceRange = (o: Pick<TourismOptionDto, "minPaise" | "maxPaise">) => (o.minPaise === o.maxPaise ? rupees(o.minPaise) : `${rupees(o.minPaise)} - ${rupees(o.maxPaise)}`);

/** The rows of an estimate, always the same ones in the same order, so that cards line up. */
export function optionRows(o: TourismOptionDto, t: T): { icon: LucideIcon; hue: string; label: string; value: ReactNode }[] {
  const none = <span className="text-muted-foreground">{t("tourism.notGiven")}</span>;
  return [
    { icon: Stethoscope, hue: "text-hue-teal", label: t("tourism.req.service"), value: o.service },
    { icon: CalendarCheck, hue: "text-hue-sky", label: t("tourism.req.earliest"), value: formatDateKey(o.earliestDate) },
    { icon: CalendarDays, hue: "text-hue-lavender", label: t("tourism.req.stay"), value: o.stayDays ?? none },
    { icon: CirclePlus, hue: "text-hue-mint", label: t("tourism.req.included"), value: o.included ?? none },
    { icon: CircleMinus, hue: "text-hue-rose", label: t("tourism.req.notIncluded"), value: o.notIncluded ?? none },
    { icon: NotebookPen, hue: "text-hue-peach", label: t("tourism.req.note"), value: o.note ?? none },
    {
      icon: CalendarClock,
      hue: "text-hue-amber",
      label: t("tourism.req.validUntil"),
      value: (
        <span className="inline-flex flex-wrap items-center gap-2">
          {formatDateKey(o.validUntil)}
          {o.expired ? <Badge tone="warning">{t("tourism.req.expired")}</Badge> : null}
        </span>
      ),
    },
  ];
}

export function OptionPrice({ option, t }: { option: TourismOptionDto; t: T }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{t("tourism.req.price")}</p>
      <p className="text-lg leading-7 font-semibold text-heading tabular-nums">{priceRange(option)}</p>
    </div>
  );
}

export function OptionRow({ row }: { row: ReturnType<typeof optionRows>[number] }) {
  const { icon: Icon, hue, label, value } = row;
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <Icon className={cn("mt-0.5 size-4 shrink-0", hue)} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="text-sm break-words whitespace-pre-line tabular-nums">{value}</div>
      </div>
    </div>
  );
}

/** Answered questions, and one still open. */
export function QuestionList({ questions, t }: { questions: TourismQuestionDto[]; t: T }) {
  if (!questions.length) return null;
  return (
    <ul className="flex flex-col gap-2 rounded-xl bg-muted/60 p-3 text-sm">
      {questions.map((q) => (
        <li key={q.id} className="flex flex-col gap-1">
          <p className="flex items-start gap-2">
            <CircleHelp className="mt-0.5 size-4 shrink-0 text-hue-peach" aria-hidden />
            <span className="min-w-0 break-words whitespace-pre-line">
              <span className="sr-only">{t("tourism.req.question")}: </span>
              {q.question}
            </span>
          </p>
          <p className="flex items-start gap-2 ps-6">
            <span className="min-w-0 break-words whitespace-pre-line">
              <span className="text-xs text-muted-foreground">{t("tourism.req.answer")}: </span>
              {q.answer ?? <span className="text-muted-foreground">{t("tourism.req.noAnswer")}</span>}
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}

const VISIT_TONE: Record<string, "success" | "warning" | "danger" | "muted" | "lavender"> = {
  CONFIRMED: "success",
  COMPLETED: "success",
  CHECKED_IN: "lavender",
  IN_CONSULTATION: "lavender",
  HELD: "warning",
  PENDING_CONFIRMATION: "warning",
  CANCELLED: "danger",
  NO_SHOW: "danger",
};

/** The booking's own status, as it is now. */
export function BookingStatus({ booking, t }: { booking: Pick<TourismLinkedBooking, "kind" | "status">; t: T }) {
  if (booking.kind === "lab") return <LabStatusPill status={booking.status} t={t} />;
  return (
    <Badge tone={VISIT_TONE[booking.status] ?? "muted"} className="h-6">
      {t(`tourism.req.visit.${booking.status}` as MessageKey)}
    </Badge>
  );
}
