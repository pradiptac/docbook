/** All user-facing dates are shown in India time, whatever the device zone. */
export const IST = "Asia/Kolkata";

const weekdayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: IST, weekday: "short" });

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

const pad2 = (n: number) => String(n).padStart(2, "0");

/** India time has no daylight saving: a fixed +05:30 offset. */
const IST_OFFSET_MS = 330 * 60_000;

/** House date format "21/12/2026" (dd/mm/yyyy) for an instant, in IST. */
export function formatIstDate(iso: string | Date) {
  const d = new Date(new Date(iso).getTime() + IST_OFFSET_MS);
  if (Number.isNaN(d.getTime())) return "";
  return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

/** "Mon, 21/12/2026, 10:30 am" */
export function formatIst(iso: string) {
  const d = new Date(iso);
  return `${weekdayFmt.format(d)}, ${formatIstDate(d)}, ${timeFmt.format(d)}`;
}

/** "21/12/2026, 10:30 am" */
export function formatIstShort(iso: string) {
  const d = new Date(iso);
  return `${formatIstDate(d)}, ${timeFmt.format(d)}`;
}

/** "10:30 am" */
export function formatIstTime(iso: string) {
  return timeFmt.format(new Date(iso));
}

/** Calendar date in IST as YYYY-MM-DD, `offsetDays` from today. */
export function istIsoDate(offsetDays = 0, now = new Date()) {
  return ymdFmt.format(new Date(now.getTime() + offsetDays * 86_400_000));
}

/**
 * "Mon, 21/12/2026" for a plain YYYY-MM-DD calendar date. Dates always carry
 * the year (dd/mm/yyyy); `year` is kept for older call sites.
 */
export function formatCalendarDate(
  ymd: string,
  opts: { weekday?: boolean; year?: boolean } = {},
) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd);
  if (!m) return ymd;
  const date = `${m[3]}/${m[2]}/${m[1]}`;
  if (opts.weekday === false) return date;
  // Noon UTC keeps the same calendar day in every zone.
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  const weekday = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short" }).format(d);
  return `${weekday}, ${date}`;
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

/** "₹500" from paise. */
export function rupees(paise: number | null | undefined) {
  if (paise == null) return "—";
  const r = paise / 100;
  return `₹${Number.isInteger(r) ? r.toLocaleString("en-IN") : r.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** "9:30 am" from minutes after midnight. */
export function minuteLabel(min: number) {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const ampm = h < 12 ? "am" : "pm";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

/** Next `count` IST calendar days starting `from` days from today. */
export function istDays(count: number, from = 0) {
  return Array.from({ length: count }, (_, i) => istIsoDate(from + i));
}

/** "Today" / "Tomorrow" / "Mon, 21/12/2026" for an IST calendar date. */
export function dayChipLabel(ymd: string) {
  if (ymd === istIsoDate(0)) return "Today";
  if (ymd === istIsoDate(1)) return "Tomorrow";
  if (ymd === istIsoDate(-1)) return "Yesterday";
  return formatCalendarDate(ymd);
}

/** Friendly status label for an appointment status code. */
export function statusLabel(status: string, over = false) {
  if (over && ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(status)) return "Not marked by the clinic yet";
  if (over && ["HELD", "PENDING_CONFIRMATION"].includes(status)) return "Expired";
  const map: Record<string, string> = {
    HELD: "Awaiting payment",
    PENDING_CONFIRMATION: "Awaiting confirmation",
    CONFIRMED: "Confirmed",
    CHECKED_IN: "Checked in",
    IN_CONSULTATION: "With the doctor",
    COMPLETED: "Attended",
    CANCELLED: "Cancelled",
    NO_SHOW: "Missed",
    EXPIRED: "Expired",
  };
  return map[status] ?? status.replace(/_/g, " ").toLowerCase();
}

/** IST calendar date (YYYY-MM-DD) of an instant. */
export function istYmdOf(iso: string) {
  return ymdFmt.format(new Date(iso));
}

/** True one hour after the visit's planned end, even if nobody marked it as done. */
export function visitIsOver(v: { endsAt: string }, now = Date.now()): boolean {
  return new Date(v.endsAt).getTime() + 3_600_000 <= now;
}
