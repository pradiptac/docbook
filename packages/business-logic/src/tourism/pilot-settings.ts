/* Pure, no imports: settings/service.ts checks values with it before saving. */

/** Admin → Settings. Both blank at first, and then nothing is limited. */
export const TOURISM_PILOT_KEYS = {
  /** One city a line, as in listTourismCities. */
  cities: "tourism.pilot_cities",
  maxOpenCases: "tourism.max_open_cases",
} as const;

const MAX_CITIES = 200;
const MAX_CASES = 100_000;

export function readPilotCities(value: string | null | undefined): string[] {
  const byKey = new Map<string, string>();
  for (const line of (value ?? "").split("\n")) {
    const city = line.trim();
    const key = city.toLowerCase();
    if (city && !byKey.has(key)) byKey.set(key, city);
  }
  return [...byKey.values()];
}

/** A message for the admin, or null. Blank values never get here. */
export function validateTourismPilotSetting(
  key: string,
  v: string,
): string | null {
  if (key === TOURISM_PILOT_KEYS.maxOpenCases) {
    return /^\d{1,6}$/.test(v) && Number(v) <= MAX_CASES
      ? null
      : "Enter a whole number from 0 to 1,00,000. Leave it blank for no limit.";
  }
  const cities = readPilotCities(v);
  return cities.length <= MAX_CITIES && cities.every((c) => c.length <= 80)
    ? null
    : "Choose the cities from the list.";
}
