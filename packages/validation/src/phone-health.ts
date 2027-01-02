/**
 * Health tracker phase 2: turns what a phone health app (Health Connect or
 * Apple Health) gives into whole India days for POST /api/v1/me/activity/sync.
 * Pure, so the app and the tests share it. Single heart beats never get here:
 * the phone already answers with the low, average and high of each hour.
 */

export const PHONE_KINDS = ["steps", "distance", "calories", "workouts", "heart", "resting", "sleep", "weight", "bp", "sugar"] as const;
export type PhoneKind = (typeof PHONE_KINDS)[number];
/** Medical readings: never on until the person turns each one on. */
export const PHONE_READING_KINDS: readonly PhoneKind[] = ["weight", "bp", "sugar"];

export type PhoneWorkout = { id: string; start: string; end: string; kind: string };
export type PhoneReading = {
  id: string;
  type: "weight" | "bp" | "sugar";
  value: number;
  value2?: number | null;
  context?: string | null;
  takenAt: string;
};
export type PhoneHeartHour = { hour: number; low: number; avg: number; high: number };

/** What one look at the phone gives. A missing list means that kind is off, an empty one that there is nothing. */
export type PhoneRaw = {
  steps?: Array<{ date: string; value: number }>;
  distanceKm?: Array<{ date: string; value: number }>;
  calories?: Array<{ date: string; value: number }>;
  resting?: Array<{ date: string; value: number }>;
  /** Times asleep, possibly overlapping when a phone and a watch both wrote the night. */
  sleep?: Array<{ start: string; end: string }>;
  heart?: Array<{ start: string; low: number; avg: number; high: number }>;
  workouts?: PhoneWorkout[];
  readings?: PhoneReading[];
};

/** One whole day. Sending it again replaces what the phone sent for that day before. */
export type PhoneDay = {
  date: string;
  steps?: number;
  distanceKm?: number;
  calories?: number;
  restingPulse?: number;
  sleepMinutes?: number;
  heart?: PhoneHeartHour[];
  workouts?: PhoneWorkout[];
  readings?: PhoneReading[];
};

const IST_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

/** The India day of a moment. */
export function istDayOf(at: string | Date): string {
  return new Date(new Date(at).getTime() + IST_MS).toISOString().slice(0, 10);
}
/** Midnight in India at the start of a day. */
export function istDayStart(date: string): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) - IST_MS);
}
export function shiftDay(date: string, by: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + by * DAY_MS).toISOString().slice(0, 10);
}

/**
 * The day a stretch of sleep belongs to. Phones cut a night into stages, so one
 * that ends before midnight still counts for the morning after: the line is 6 pm.
 */
function sleepDayOf(end: string): string {
  return istDayOf(new Date(Date.parse(end) + 6 * 3_600_000));
}

/** Minutes covered by the intervals, counting time that overlaps once. */
export function coveredMinutes(list: Array<{ start: string; end: string }>): number {
  const spans = list
    .map((s) => [Date.parse(s.start), Date.parse(s.end)] as const)
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  let total = 0;
  let until = -Infinity;
  for (const [a, b] of spans) {
    if (b <= until) continue;
    total += b - Math.max(a, until);
    until = b;
  }
  return Math.round(total / 60_000);
}

/**
 * The same workout written by a phone and a watch is kept once: when two
 * overlap by more than half of the shorter one, the longer one stays.
 */
export function dropRepeatedWorkouts<T extends { start: string; end: string }>(list: T[]): T[] {
  const span = (w: T) => Date.parse(w.end) - Date.parse(w.start);
  const kept: T[] = [];
  for (const w of list.filter((x) => span(x) > 0).sort((a, b) => span(b) - span(a))) {
    const repeated = kept.some((k) => {
      const shared = Math.min(Date.parse(k.end), Date.parse(w.end)) - Math.max(Date.parse(k.start), Date.parse(w.start));
      return shared > span(w) / 2;
    });
    if (!repeated) kept.push(w);
  }
  return kept.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

/** Whole India days from `from` to `to`. A night's sleep belongs to the morning after it. */
export function buildPhoneDays(raw: PhoneRaw, from: string, to: string): PhoneDay[] {
  const days: PhoneDay[] = [];
  const on = (list: Array<{ date: string; value: number }> | undefined, date: string) => list?.find((x) => x.date === date)?.value;
  for (let date = from; date <= to; date = shiftDay(date, 1)) {
    const day: PhoneDay = { date };
    const steps = on(raw.steps, date);
    const km = on(raw.distanceKm, date);
    const kcal = on(raw.calories, date);
    const resting = on(raw.resting, date);
    if (steps) day.steps = Math.round(steps);
    if (km) day.distanceKm = Math.round(km * 1000) / 1000;
    if (kcal) day.calories = Math.round(kcal);
    if (resting) day.restingPulse = Math.round(resting);
    if (raw.sleep) {
      const minutes = coveredMinutes(raw.sleep.filter((s) => sleepDayOf(s.end) === date));
      if (minutes) day.sleepMinutes = minutes;
    }
    if (raw.heart)
      day.heart = raw.heart
        .filter((h) => istDayOf(h.start) === date)
        .map((h) => ({
          hour: new Date(Date.parse(h.start) + IST_MS).getUTCHours(),
          low: Math.round(h.low),
          avg: Math.round(h.avg),
          high: Math.round(h.high),
        }));
    if (raw.workouts) day.workouts = dropRepeatedWorkouts(raw.workouts.filter((w) => istDayOf(w.start) === date));
    if (raw.readings) day.readings = raw.readings.filter((r) => istDayOf(r.takenAt) === date);
    days.push(day);
  }
  return days;
}
