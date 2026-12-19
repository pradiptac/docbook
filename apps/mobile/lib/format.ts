/** All user-facing dates are shown in India time, whatever the device zone. */
export const IST = "Asia/Kolkata";

const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const shortDateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST,
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const timeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const ymdFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: IST,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "Mon, 21 Dec, 10:30 am" */
export function formatIst(iso: string) {
  return dateTimeFmt.format(new Date(iso));
}

/** "21 Dec, 10:30 am" */
export function formatIstShort(iso: string) {
  return shortDateTimeFmt.format(new Date(iso));
}

/** "10:30 am" */
export function formatIstTime(iso: string) {
  return timeFmt.format(new Date(iso));
}

/** Calendar date in IST as YYYY-MM-DD, `offsetDays` from today. */
export function istIsoDate(offsetDays = 0, now = new Date()) {
  return ymdFmt.format(new Date(now.getTime() + offsetDays * 86_400_000));
}

/** "Mon, 21 Dec 2026" for a plain YYYY-MM-DD calendar date. */
export function formatCalendarDate(
  ymd: string,
  opts: { weekday?: boolean; year?: boolean } = {},
) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd);
  if (!m) return ymd;
  // Noon UTC keeps the same calendar day in every zone.
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    ...(opts.weekday === false ? {} : { weekday: "short" }),
    day: "numeric",
    month: "short",
    ...(opts.year ? { year: "numeric" } : {}),
  }).format(d);
}

/** Valid real calendar date in YYYY-MM-DD form. */
export function isValidYmd(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
  );
}
