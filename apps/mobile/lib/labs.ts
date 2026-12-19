import type { MessageKey } from "@docbook/i18n";
import type { PillTone } from "@/components/ui";

export const SAMPLE_KEYS: Record<string, MessageKey> = {
  blood: "labs.sampleBlood",
  urine: "labs.sampleUrine",
  stool: "labs.sampleStool",
  swab: "labs.sampleSwab",
  saliva: "labs.sampleSaliva",
  imaging: "labs.sampleImaging",
  other: "labs.sampleOther",
};

export const LAB_STATUS_KEYS: Record<string, MessageKey> = {
  PENDING_PAYMENT: "labs.stPending",
  BOOKED: "labs.stBooked",
  SAMPLE_COLLECTED: "labs.stCollected",
  PROCESSING: "labs.stProcessing",
  REPORT_READY: "labs.stReport",
  COMPLETED: "labs.stCompleted",
  CANCELLED: "labs.stCancelled",
};

export const LAB_STATUS_TONE: Record<string, PillTone> = {
  PENDING_PAYMENT: "amber",
  BOOKED: "teal",
  SAMPLE_COLLECTED: "teal",
  PROCESSING: "teal",
  REPORT_READY: "mint",
  COMPLETED: "mint",
  CANCELLED: "grey",
};

/** Steps shown on the order screen, in order. */
export const LAB_STEPS = ["BOOKED", "SAMPLE_COLLECTED", "PROCESSING", "REPORT_READY", "COMPLETED"] as const;

export function turnaroundText(t: (k: MessageKey, p?: Record<string, string | number>) => string, hours: number) {
  return hours >= 48 && hours % 24 === 0 ? t("labs.reportInDays", { n: hours / 24 }) : t("labs.reportInHours", { n: hours });
}

function intlLocale(locale: string) {
  return locale === "en" ? "en-IN" : `${locale}-IN`;
}

/** "9:00 am – 10:00 am" in IST. */
export function slotRange(startIso: string, endIso: string, locale: string) {
  const f = (iso: string) => new Date(iso).toLocaleTimeString(intlLocale(locale), { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  return `${f(startIso)} – ${f(endIso)}`;
}

/** "Mon, 21 Dec, 9:00 am" in IST. */
export function slotWhen(iso: string, locale: string) {
  return new Date(iso).toLocaleString(intlLocale(locale), { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

/** "Mon 21" day chip for an IST date. */
export function dayLabel(ymd: string, locale: string) {
  return new Date(`${ymd}T12:00:00+05:30`).toLocaleDateString(intlLocale(locale), { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}
