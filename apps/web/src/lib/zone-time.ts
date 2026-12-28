/*
 * Times of a trip plan, each on the clocks of its own place. The server sends
 * the wall time ("2026-12-18T10:30") with its IANA zone, so nothing here
 * depends on the time zone of the reader's device.
 */

const weekday = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  weekday: "short",
});

/** "Fri, 18/12/2026" */
export function planDay(local: string): string {
  const [y, m, d] = local.slice(0, 10).split("-");
  return `${weekday.format(new Date(`${local.slice(0, 10)}T00:00Z`))}, ${d}/${m}/${y}`;
}

/** "10:30 am" */
export function planTime(local: string): string {
  const [h, m] = local.slice(11, 16).split(":").map(Number) as [number, number];
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** "Asia/Ho_Chi_Minh" → "Ho Chi Minh" */
export const zoneCity = (zone: string) =>
  (zone.split("/").pop() ?? zone).replaceAll("_", " ");

/** "Dubai (Asia)", for a list to choose from. */
export const zoneLabel = (zone: string) =>
  zone.includes("/")
    ? `${zoneCity(zone)} (${zone.slice(0, zone.indexOf("/"))})`
    : zone;

/** "Dubai, GMT+4": the offset that counts at that moment. */
export function zoneName(at: string, zone: string): string {
  const offset = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    timeZoneName: "shortOffset",
  })
    .formatToParts(new Date(at))
    .find((p) => p.type === "timeZoneName")?.value;
  return offset ? `${zoneCity(zone)}, ${offset}` : zoneCity(zone);
}

function offsetMs(ms: number, zone: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(ms))
      .map((x) => [x.type, x.value]),
  );
  return (
    Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}Z`) - ms
  );
}

/** Do the clocks there show this time twice that day? The server decides; this only asks early. */
export function isShownTwice(local: string, zone: string): boolean {
  const wall = Date.parse(`${local}:00Z`);
  if (Number.isNaN(wall)) return false;
  const day = 86_400_000;
  const [a, b] = [offsetMs(wall - day, zone), offsetMs(wall + day, zone)];
  return (
    a !== b &&
    offsetMs(wall - a, zone) === a &&
    offsetMs(wall - b, zone) === b
  );
}
