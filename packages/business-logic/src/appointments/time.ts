/** Asia/Kolkata is fixed UTC+05:30 (no DST). */

export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export type WeeklySlot = { day: number; start: string; end: string };

export function parseHm(hm: string): number {
  const [h, m] = hm.split(":").map((x) => Number(x));
  if (
    !Number.isInteger(h) ||
    !Number.isInteger(m) ||
    h! < 0 ||
    h! > 23 ||
    m! < 0 ||
    m! > 59
  ) {
    throw new Error(`Invalid HH:mm value: ${hm}`);
  }
  return h! * 60 + m!;
}

/** Interpret a calendar date + local IST minutes as a UTC Date. */
export function istWallToUtc(
  year: number,
  month: number,
  day: number,
  minuteOfDay: number,
): Date {
  const hours = Math.floor(minuteOfDay / 60);
  const minutes = minuteOfDay % 60;
  return new Date(
    Date.UTC(year, month - 1, day, hours, minutes, 0, 0) - IST_OFFSET_MS,
  );
}

export function utcToIstParts(utc: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dayOfWeek: number;
  minuteOfDay: number;
} {
  const ist = new Date(utc.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth() + 1;
  const day = ist.getUTCDate();
  const hour = ist.getUTCHours();
  const minute = ist.getUTCMinutes();
  const dayOfWeek = ist.getUTCDay();
  return {
    year,
    month,
    day,
    hour,
    minute,
    dayOfWeek,
    minuteOfDay: hour * 60 + minute,
  };
}

export function parseIsoDate(date: string): {
  year: number;
  month: number;
  day: number;
} {
  const [y, m, d] = date.split("-").map((x) => Number(x));
  if (!y || !m || !d) throw new Error(`Invalid date: ${date}`);
  // Reject impossible calendar dates (e.g. 2026-13-45).
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() + 1 !== m ||
    probe.getUTCDate() !== d
  ) {
    throw new Error(`Invalid date: ${date}`);
  }
  return { year: y, month: m, day: d };
}

/** True when YYYY-MM-DD is a real Gregorian calendar day. */
export function isValidIsoDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  try {
    parseIsoDate(date);
    return true;
  } catch {
    return false;
  }
}

export function istDateDayOfWeek(year: number, month: number, day: number) {
  // Noon IST → stable weekday
  const utc = istWallToUtc(year, month, day, 12 * 60);
  return utcToIstParts(utc).dayOfWeek;
}
