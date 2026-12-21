const IST = "Asia/Kolkata";

const ddmmyyyyFmt = new Intl.DateTimeFormat("en-GB", {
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


const hourFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: IST,
  hour: "2-digit",
  hourCycle: "h23",
});

const dateKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: IST,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The house date format, dd/mm/yyyy, in IST: "18/12/2026". */
export function formatDate(iso: string | Date | null | undefined): string {
  if (iso == null) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : ddmmyyyyFmt.format(d);
}

/** dd/mm/yyyy for a calendar date key ("2026-12-18") without time-zone shifts. */
export function formatDateKey(key: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(key);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : key;
}

/** "18/12/2026, 10:30 am" in IST. */
export function formatDateTime(iso: string | Date | null | undefined): string {
  if (iso == null) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${ddmmyyyyFmt.format(d)}, ${timeFmt.format(d)}`;
}

/** "Tue, 18/12/2026, 10:30 am" in IST. */
export function formatIstDateTime(iso: string | Date): string {
  const d = new Date(iso);
  return `${weekdayFmt.format(d)}, ${ddmmyyyyFmt.format(d)}, ${timeFmt.format(d)}`;
}

/** "10:30 am" in IST. */
export function formatIstTime(iso: string | Date): string {
  return timeFmt.format(new Date(iso));
}

/** "Tue, 18/12/2026" in IST. */
export function formatIstDay(iso: string | Date): string {
  const d = new Date(iso);
  return `${weekdayFmt.format(d)}, ${ddmmyyyyFmt.format(d)}`;
}

/** Hour of day 0–23 in IST. */
export function istHour(iso: string | Date): number {
  return Number(hourFmt.format(new Date(iso))) % 24;
}

/** YYYY-MM-DD calendar date in IST. */
export function istDateKey(at: Date = new Date()): string {
  return dateKeyFmt.format(at);
}

/** Consecutive IST calendar dates starting today. */
export function nextIstDateKeys(count: number, from: Date = new Date()): string[] {
  const [y, m, d] = istDateKey(from).split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const day = new Date(Date.UTC(y, m - 1, d + i));
    return day.toISOString().slice(0, 10);
  });
}

export function formatFeePaise(paise: number | null | undefined): string | null {
  if (paise == null) return null;
  return `₹${(paise / 100).toFixed(0)}`;
}

export function initialsOf(name: string | null | undefined, fallback = "Dr"): string {
  const parts = (name ?? "")
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  const value = parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
  return value || fallback;
}

/** Patient-facing fee label: "Free" for a zero fee, otherwise "₹500". */
export function formatPublicFee(paise: number | null | undefined): string | null {
  if (paise == null) return null;
  return paise === 0 ? "Free" : formatFeePaise(paise);
}
