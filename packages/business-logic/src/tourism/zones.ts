/* Wall-clock times in a named time zone, both ways. Intl only: no zone data of
 * our own, so new rules arrive with the runtime. */

const fields = new Map<string, Intl.DateTimeFormat>();

function clock(zone: string): Intl.DateTimeFormat {
  let f = fields.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    fields.set(zone, f);
  }
  return f;
}

/** "2027-03-28T02:30" as the clocks there show it. */
export function wallTime(at: Date, zone: string): string {
  const p = Object.fromEntries(
    clock(zone)
      .formatToParts(at)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** The runtime still lists some places under an old spelling. */
const NEW_NAMES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Europe/Kiev": "Europe/Kyiv",
};

let zones: string[] | null = null;

/** Every zone people can choose, by IANA name. */
export function tourismZones(): string[] {
  zones ??= [
    ...new Set(
      Intl.supportedValuesOf("timeZone")
        .map((z) => NEW_NAMES[z] ?? z)
        .filter((z) => z.includes("/") && !z.startsWith("Etc/")),
    ),
  ].sort();
  return zones;
}

export const isTourismZone = (zone: unknown): zone is string =>
  typeof zone === "string" && tourismZones().includes(zone);

/**
 * The moments at which the clocks there show this time: one as a rule, none in
 * the hour skipped in spring, two (earlier first) in the hour repeated in autumn.
 */
export function momentsOf(wall: string, zone: string): Date[] {
  const guess = Date.parse(`${wall}:00Z`);
  if (Number.isNaN(guess)) return [];
  // Offsets of a day before and after cover any change near this time.
  const offsets = [-86_400_000, 0, 86_400_000].map((d) => {
    const at = new Date(guess + d);
    return Date.parse(`${wallTime(at, zone)}:00Z`) - at.getTime();
  });
  return [...new Set(offsets.map((o) => guess - o))]
    .sort((a, b) => a - b)
    .map((ms) => new Date(ms))
    .filter((at) => wallTime(at, zone) === wall);
}
