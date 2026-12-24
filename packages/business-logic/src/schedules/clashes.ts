import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";

/**
 * A doctor can't be in two places at once. These checks stop weekly hours at
 * one place (a clinic, or the doctor's own chamber) from overlapping the hours
 * already set at another of the doctor's places.
 */

export type WeeklySlot = { day: number; start: string; end: string };

export type HoursClash = {
  day: number;
  start: string;
  end: string;
  /** Where the doctor already has hours, e.g. "Care Clinic, Indiranagar" or "own chamber". */
  place: string;
  otherStart: string;
  otherEnd: string;
};

const DAY = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function slotsOf(value: unknown): WeeklySlot[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (s): s is WeeklySlot =>
      !!s &&
      typeof s === "object" &&
      typeof (s as WeeklySlot).day === "number" &&
      typeof (s as WeeklySlot).start === "string" &&
      typeof (s as WeeklySlot).end === "string",
  );
}

/** Pairs of slots on the same weekday whose times overlap (touching ends are fine). */
export function overlappingSlots(
  mine: WeeklySlot[],
  others: Array<{ place: string; slots: WeeklySlot[] }>,
): HoursClash[] {
  const out: HoursClash[] = [];
  for (const s of mine) {
    for (const o of others) {
      for (const t of o.slots) {
        if (t.day === s.day && s.start < t.end && t.start < s.end) {
          out.push({
            ...s,
            place: o.place,
            otherStart: t.start,
            otherEnd: t.end,
          });
        }
      }
    }
  }
  return out.sort(
    (a, b) =>
      ((a.day + 6) % 7) - ((b.day + 6) % 7) || a.start.localeCompare(b.start),
  );
}

/** Plain warning for the person saving the hours. */
export function clashMessage(
  clashes: HoursClash[],
  doctorName: string | null,
): string {
  const first = clashes[0]!;
  const who = doctorName?.trim() ? doctorName.trim() : "The doctor";
  const more =
    clashes.length > 1
      ? ` (${clashes.length - 1} more overlap${clashes.length > 2 ? "s" : ""})`
      : "";
  return (
    `${who} already works at ${first.place} on ${DAY[first.day]} ${first.otherStart}–${first.otherEnd}, ` +
    `which overlaps ${first.start}–${first.end}${more}. A doctor can't be in two places at once: choose other times.`
  );
}

/**
 * Throws HOURS_CLASH (409) when `slots` overlap the doctor's hours at any other
 * place. `at` is the place being saved, which is left out of the comparison.
 */
export async function assertNoHoursClash(
  db: PrismaClient,
  doctorProfileId: string,
  slots: WeeklySlot[],
  at: { associationId: string } | { ownChamber: true },
): Promise<void> {
  if (slots.length === 0) return;
  const doctor = await db.doctorProfile.findUnique({
    where: { id: doctorProfileId },
    select: {
      displayName: true,
      weeklyAvailability: true,
      _count: { select: { locations: true } },
      associations: {
        where: {
          status: "ACTIVE",
          ...("associationId" in at ? { id: { not: at.associationId } } : {}),
        },
        select: {
          clinic: { select: { name: true } },
          branch: { select: { name: true } },
          schedules: {
            where: { isActive: true },
            select: { weeklyAvailability: true },
          },
        },
      },
    },
  });
  if (!doctor) return;
  // Own hours only take bookings at a chamber; without one there is nothing to clash.
  if ("ownChamber" in at && doctor._count.locations === 0) return;

  const others: Array<{ place: string; slots: WeeklySlot[] }> = [];
  // The doctor's own hours count only where they have a chamber to be at.
  if (!("ownChamber" in at) && doctor._count.locations > 0) {
    others.push({
      place: "their own chamber",
      slots: slotsOf(doctor.weeklyAvailability),
    });
  }
  for (const a of doctor.associations) {
    const place =
      a.branch.name && a.branch.name !== a.clinic.name
        ? `${a.clinic.name}, ${a.branch.name}`
        : a.clinic.name;
    for (const s of a.schedules)
      others.push({ place, slots: slotsOf(s.weeklyAvailability) });
  }

  const clashes = overlappingSlots(slots, others);
  if (clashes.length) {
    throw new AuthorizationError(
      "HOURS_CLASH",
      clashMessage(clashes, doctor.displayName),
      409,
    );
  }
}
