import type {
  TourismPartnerType,
  TourismPlanEntry,
  TourismPlanMoment,
  TourismProviderKind,
  TourismStatus,
} from "@docbook/api-client";
import { ApiClientError } from "@docbook/api-client";
import { LOCALE_LABELS, isLocale, type MessageKey } from "@docbook/i18n";
import type { IconName } from "@/components/ui";
import { formatCalendarDate, minuteLabel } from "./format";
import type { Hue } from "./theme";

/** Medical tourism on the phone: looks, dates and error messages. The rules live on the server. */
export type T = (
  key: MessageKey,
  params?: Record<string, string | number>,
) => string;
export type Look = { icon: IconName; hue: Hue };

/** The usual path of a trip, in order. */
export const TRIP_PATH = [
  "SUBMITTED",
  "TRIAGE",
  "PROVIDER_MATCHING",
  "OPTIONS_READY",
  "CONFIRMED",
  "IN_PROGRESS",
  "CLOSED",
] as const satisfies readonly TourismStatus[];
export const tripIsOpen = (s: TourismStatus) =>
  s !== "CLOSED" && s !== "CANCELLED";

export const STATUS_LOOK: Record<TourismStatus, Look> = {
  SUBMITTED: { hue: "sky", icon: "file-tray-outline" },
  TRIAGE: { hue: "lavender", icon: "search-outline" },
  PROVIDER_MATCHING: { hue: "amber", icon: "medkit-outline" },
  OPTIONS_READY: { hue: "peach", icon: "list-outline" },
  CONFIRMED: { hue: "teal", icon: "clipboard-outline" },
  IN_PROGRESS: { hue: "mint", icon: "airplane-outline" },
  CLOSED: { hue: "teal", icon: "checkmark-circle-outline" },
  PAUSED: { hue: "amber", icon: "pause-circle-outline" },
  CANCELLED: { hue: "rose", icon: "close-circle-outline" },
};

export const PROVIDER_LOOK: Record<
  TourismProviderKind,
  Look & { label: MessageKey }
> = {
  DOCTOR: { icon: "medkit-outline", hue: "teal", label: "tourism.req.doctor" },
  CLINIC: {
    icon: "business-outline",
    hue: "lavender",
    label: "tourism.req.clinic",
  },
  LAB: { icon: "flask-outline", hue: "peach", label: "tourism.req.lab" },
};

export const PARTNER_LOOK: Record<TourismPartnerType, Look> = {
  TRAVEL_AGENT: { icon: "airplane-outline", hue: "sky" },
  HOTEL: { icon: "bed-outline", hue: "lavender" },
  TRANSPORT: { icon: "car-outline", hue: "amber" },
  LOCAL_HELPER: { icon: "heart-outline", hue: "rose" },
  INTERPRETER: { icon: "language-outline", hue: "mint" },
};

export const PLAN_LOOK: Record<TourismPlanEntry["type"], Look> = {
  TRAVEL: { icon: "airplane-outline", hue: "sky" },
  STAY: { icon: "bed-outline", hue: "lavender" },
  TRANSPORT: { icon: "car-outline", hue: "amber" },
  APPOINTMENT: { icon: "medkit-outline", hue: "teal" },
  HELPER: { icon: "language-outline", hue: "mint" },
  OTHER: { icon: "pin-outline", hue: "peach" },
};

/** "21/12/2026" from a calendar date (YYYY-MM-DD). */
export const day = (ymd: string) => formatCalendarDate(ymd, { weekday: false });

export function travelWindow(
  t: T,
  from: string | null,
  to: string | null,
): string | null {
  if (from && to) return from === to ? day(from) : `${day(from)} - ${day(to)}`;
  if (from) return t("tourism.fromDate", { date: day(from) });
  if (to) return t("tourism.untilDate", { date: day(to) });
  return null;
}

export const languageName = (code: string) =>
  isLocale(code) ? LOCALE_LABELS[code].native : code;

/** "United Arab Emirates", or the code where the phone has no country names. */
export function countryName(
  code: string | null,
  locale: string,
): string | null {
  if (!code) return null;
  try {
    return (
      new Intl.DisplayNames([locale, "en"], { type: "region" }).of(code) ?? code
    );
  } catch {
    return code;
  }
}

/*
 * Times of a trip plan, on the clocks of each place. The server sends the wall
 * time together with the moment, so nothing here asks the phone about time
 * zones: its engine may not know them, and its own zone must not matter.
 */

/** "Fri, 18/12/2026" */
export const planDay = (local: string) =>
  formatCalendarDate(local.slice(0, 10));

/** "10:30 am" */
export function planTime(local: string): string {
  const [h = 0, m = 0] = local.slice(11, 16).split(":").map(Number);
  return minuteLabel(h * 60 + m);
}

/** "Dubai, GMT+4": the place, and the offset that counts at that moment. */
export function zoneName({ at, zone, local }: TourismPlanMoment): string {
  const city = (zone.split("/").pop() ?? zone).replace(/_/g, " ");
  const offset = Math.round(
    (Date.parse(`${local.slice(0, 16)}:00Z`) - Date.parse(at)) / 60_000,
  );
  if (Number.isNaN(offset)) return city;
  const abs = Math.abs(offset);
  const minutes = abs % 60 ? `:${String(abs % 60).padStart(2, "0")}` : "";
  return `${city}, GMT${offset ? `${offset < 0 ? "-" : "+"}${Math.floor(abs / 60)}${minutes}` : ""}`;
}

const ERROR_KEY: Partial<Record<string, MessageKey>> = {
  RATE_LIMITED: "tourism.eRate",
  INVALID_STATE: "tourism.eChanged",
  REFUND_CHANGED: "tourism.eRefundChanged",
  VALIDATION_ERROR: "tourism.eCheck",
  ALREADY_ASKED: "tourism.req.eAsked",
  ALREADY_CHOSEN: "tourism.req.eChosen",
  ALREADY_LINKED: "tourism.req.eLinked",
  BOOKING_NOT_FOUND: "tourism.req.eBooking",
  OPTION_EXPIRED: "tourism.req.eExpired",
  PROVIDER_UNAVAILABLE: "tourism.req.unavailable",
};

/** The message for a failed call, in the person's language. */
export function tourismError(
  t: T,
  err: unknown,
  keys: Partial<Record<string, MessageKey>> = {},
): string {
  const code = err instanceof ApiClientError ? err.code : "";
  return t(keys[code] ?? ERROR_KEY[code] ?? "tourism.eGeneric");
}

/** Switched off, or not (or no longer) this person's. */
export const isGone = (err: unknown) =>
  err instanceof ApiClientError && err.status === 404;

/** Whole paise from a typed rupee amount, or null. */
export function paiseFrom(text: string): number | null {
  const m = /^\d{1,9}(\.\d{1,2})?$/.exec(text.trim());
  const paise = m ? Math.round(Number(text) * 100) : 0;
  return paise > 0 ? paise : null;
}
export const rupeeText = (paise: number | null | undefined) =>
  paise == null ? "" : String(paise / 100);
