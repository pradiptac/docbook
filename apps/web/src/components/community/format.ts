import { formatDate } from "@/lib/format-ist";

/** "19/12/2026" in IST. */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : formatDate(d);
}

/** ISO date (YYYY-MM-DD) for <time dateTime>. */
export function isoDay(iso: string | null | undefined): string | undefined {
  return iso ? iso.slice(0, 10) : undefined;
}
