import { LOCALE_LABELS, type Locale } from "./locales";

const IST = "Asia/Kolkata";

export function formatInr(paise: number, locale: Locale): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat(LOCALE_LABELS[locale].bcp47, {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function formatDateTime(iso: string | Date, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_LABELS[locale].bcp47, {
    timeZone: IST,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(typeof iso === "string" ? new Date(iso) : iso);
}

export function formatDate(iso: string | Date, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_LABELS[locale].bcp47, {
    timeZone: IST,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(typeof iso === "string" ? new Date(iso) : iso);
}
