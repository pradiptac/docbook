import { istWallToUtc, utcToIstParts } from "../appointments/time";

/** YYYY-MM-DD for the IST calendar day of `now` plus `days`. */
export function istDateString(now = new Date(), days = 0): string {
  const p = utcToIstParts(now);
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return d.toISOString().slice(0, 10);
}

/** UTC midnight Date for a YYYY-MM-DD string (Prisma @db.Date). */
export function dateOnly(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error("Date must be YYYY-MM-DD.");
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

/** UTC instants bounding the IST calendar day `iso`. */
export function istDayRange(iso: string): { start: Date; end: Date } {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const start = istWallToUtc(y, m, d, 0);
  return { start, end: new Date(start.getTime() + 86_400_000) };
}

/** Minutes since IST midnight. */
export function istMinuteOfDay(now = new Date()): number {
  const p = utcToIstParts(now);
  return p.hour * 60 + p.minute;
}
