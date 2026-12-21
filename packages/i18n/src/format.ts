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

/** House date format: dd/mm/yyyy in IST, whatever the UI language. */
const ddmmyyyy = new Intl.DateTimeFormat("en-GB", {
  timeZone: IST,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function toDate(iso: string | Date): Date {
  return typeof iso === "string" ? new Date(iso) : iso;
}

/** "Tue, 18/12/2026, 10:30 am": weekday and time in the UI language. */
export function formatDateTime(iso: string | Date, locale: Locale): string {
  const d = toDate(iso);
  const bcp47 = LOCALE_LABELS[locale].bcp47;
  const weekday = new Intl.DateTimeFormat(bcp47, { timeZone: IST, weekday: "short" }).format(d);
  const time = new Intl.DateTimeFormat(bcp47, {
    timeZone: IST,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return `${weekday}, ${ddmmyyyy.format(d)}, ${time}`;
}

/** "18/12/2026" in IST. The locale is kept for call-site compatibility. */
export function formatDate(iso: string | Date, _locale?: Locale): string {
  return ddmmyyyy.format(toDate(iso));
}
