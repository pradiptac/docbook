/**
 * House date format for anything a person reads (emails, SMS, WhatsApp,
 * push, reports): dd/mm/yyyy in IST, with the time after it where needed.
 * Machine formats (ISO, ICS, date keys) must not use these.
 */
const IST = "Asia/Kolkata";

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: IST,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const weekdayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: IST, weekday: "short" });

const timeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function toDate(value: string | Date): Date {
  return typeof value === "string" ? new Date(value) : value;
}

/** "18/12/2026" in IST. */
export function formatIstDate(value: string | Date): string {
  return dateFmt.format(toDate(value));
}

/** "10:30 am" in IST. */
export function formatIstClock(value: string | Date): string {
  return timeFmt.format(toDate(value));
}

/** "18/12/2026, 10:30 am" in IST. */
export function formatIstDateTime(value: string | Date): string {
  const d = toDate(value);
  return `${dateFmt.format(d)}, ${timeFmt.format(d)}`;
}

/** "Tue, 18/12/2026" in IST. */
export function formatIstWeekdayDate(value: string | Date): string {
  const d = toDate(value);
  return `${weekdayFmt.format(d)}, ${dateFmt.format(d)}`;
}

/** "Tue, 18/12/2026, 10:30 am" in IST. */
export function formatIstWeekdayDateTime(value: string | Date): string {
  const d = toDate(value);
  return `${weekdayFmt.format(d)}, ${dateFmt.format(d)}, ${timeFmt.format(d)}`;
}

/** dd/mm/yyyy for a calendar date key ("2026-12-18"), no time-zone shift. */
export function formatDateKey(key: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(key);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : key;
}
