/** A visit can run late: it counts as over one hour after its planned end. */
const LATE_MS = 60 * 60_000;

/** True once the visit's time has passed, even if nobody marked it as done. */
export function visitIsOver(v: { endsAt: string | Date }, now = Date.now()): boolean {
  return new Date(v.endsAt).getTime() + LATE_MS <= now;
}

/** Coming visits first (soonest on top), then the past ones (newest on top). */
export function comingFirst<T extends { startsAt: string; endsAt: string }>(visits: T[], isOpen: (v: T) => boolean, now = Date.now()): T[] {
  const coming = visits.filter((v) => isOpen(v) && !visitIsOver(v, now)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const set = new Set(coming);
  return [...coming, ...visits.filter((v) => !set.has(v)).sort((a, b) => b.startsAt.localeCompare(a.startsAt))];
}
