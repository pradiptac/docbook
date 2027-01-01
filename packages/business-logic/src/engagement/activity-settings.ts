/** Health tracker settings. No other imports, so settings/service can read this file. */

export const DEFAULT_WORKOUT_TYPES = ["Walk", "Run", "Cycle", "Yoga", "Gym", "Swim", "Dance", "Sport"] as const;

/** "Walk, Run, Yoga" → a clean list without repeats. */
export function parseWorkoutTypes(value: string): string[] {
  const seen = new Set<string>();
  return value
    .split(/[,\n]/)
    .map((s) => s.trim().replace(/\s+/g, " "))
    .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()));
}

export function validateActivitySetting(key: string, v: string): string | null {
  if (key === "activity.workout_types") {
    const list = parseWorkoutTypes(v);
    if (!list.length || list.length > 20) return "Enter 1 to 20 workouts, with commas between them.";
    return list.some((t) => t.length > 30) ? "Keep each workout under 30 letters." : null;
  }
  return v === "true" || v === "false" ? null : "Choose on or off.";
}
