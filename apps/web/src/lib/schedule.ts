/** Weekly hours as stored on doctor profiles and clinic schedules: [{ day: 0-6, start: "HH:MM", end: "HH:MM" }]. */
export type ScheduleSlot = { day: number; start: string; end: string };
export type ScheduleSeries = { id: string; label: string; slots: ScheduleSlot[] };

export const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Keep only well-formed slots with start before end. */
export function cleanSlots(raw: unknown): ScheduleSlot[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((s) => {
    if (!s || typeof s !== "object") return [];
    const v = s as Partial<ScheduleSlot>;
    if (typeof v.day !== "number" || typeof v.start !== "string" || typeof v.end !== "string") return [];
    if (!/^\d{1,2}:\d{2}$/.test(v.start) || !/^\d{1,2}:\d{2}$/.test(v.end) || toMin(v.end) <= toMin(v.start)) return [];
    return [{ day: v.day, start: v.start, end: v.end }];
  });
}
