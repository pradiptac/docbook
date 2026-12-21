/**
 * Date ranges picked on report pages (earnings, payouts). Days are IST
 * calendar days written YYYY-MM-DD; `to` is the last day included.
 */
export const RANGE_PRESETS = [
  { value: "this-month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "last-3", label: "Last 3 months" },
  { value: "last-6", label: "Last 6 months" },
  { value: "last-12", label: "Last 12 months" },
  { value: "this-fy", label: "This financial year" },
  { value: "last-fy", label: "Last financial year" },
  { value: "custom", label: "Custom dates" },
] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number]["value"];

export type DateRange = {
  preset: RangePreset;
  /** First day, YYYY-MM-DD (IST). */
  fromDay: string;
  /** Last day included, YYYY-MM-DD (IST). */
  toDay: string;
  /** Start instant (IST midnight of fromDay). */
  from: Date;
  /** End instant, exclusive (IST midnight after toDay). */
  to: Date;
  /** Readable range, e.g. "1 Jul 2026 – 21 Dec 2026". */
  label: string;
  /** Today in IST, the latest day that can be picked. */
  today: string;
};

const IST = 5.5 * 3600_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Longest custom range, in months. */
export const RANGE_MAX_MONTHS = 24;

const ymd = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const istStart = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - IST);
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const validDay = (s: string | undefined): s is string =>
  !!s && DAY.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

function presetDays(preset: RangePreset, today: string): [string, string] {
  const [y, m] = today.split("-").map(Number) as [number, number];
  const mi = m - 1;
  const fyStart = mi >= 3 ? y : y - 1; // Indian financial year starts 1 April
  switch (preset) {
    case "this-month":
      return [ymd(y, mi, 1), today];
    case "last-month":
      return [ymd(y, mi - 1, 1), ymd(y, mi, 0)];
    case "last-3":
      return [ymd(y, mi - 2, 1), today];
    case "last-12":
      return [ymd(y, mi - 11, 1), today];
    case "this-fy":
      return [ymd(fyStart, 3, 1), today];
    case "last-fy":
      return [ymd(fyStart - 1, 3, 1), ymd(fyStart, 2, 31)];
    default:
      return [ymd(y, mi - 5, 1), today];
  }
}

const fmt = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Read `range`, `from` and `to` from the query; falls back to `fallback`. */
export function parseDateRange(
  sp: Record<string, string | string[] | undefined>,
  fallback: RangePreset = "last-6",
  now = new Date(),
): DateRange {
  const one = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const today = new Date(now.getTime() + IST).toISOString().slice(0, 10);
  const asked = one("range");
  let preset: RangePreset = RANGE_PRESETS.some((p) => p.value === asked) ? (asked as RangePreset) : fallback;
  let fromDay: string;
  let toDay: string;
  const f = one("from");
  const t = one("to");
  if ((preset === "custom" || !asked) && validDay(f) && validDay(t)) {
    preset = "custom";
    fromDay = f <= t ? f : t;
    toDay = f <= t ? t : f;
    if (toDay > today) toDay = today;
    if (fromDay > toDay) fromDay = toDay;
    const [ty, tm] = toDay.split("-").map(Number) as [number, number];
    const earliest = ymd(ty, tm - 1 - (RANGE_MAX_MONTHS - 1), 1);
    if (fromDay < earliest) fromDay = earliest;
  } else {
    if (preset === "custom") preset = fallback;
    [fromDay, toDay] = presetDays(preset, today);
  }
  return {
    preset,
    fromDay,
    toDay,
    from: istStart(fromDay),
    to: istStart(addDays(toDay, 1)),
    label: fromDay === toDay ? fmt(fromDay) : `${fmt(fromDay)} – ${fmt(toDay)}`,
    today,
  };
}

/** Query string for a range, for links such as CSV exports. */
export function rangeQuery(r: DateRange): string {
  return r.preset === "custom"
    ? `range=custom&from=${r.fromDay}&to=${r.toDay}`
    : `range=${r.preset}`;
}
