import type { PrismaClient } from "@docbook/database";

/** One place a patient can see the doctor: their own chamber or a linked clinic. */
export type DoctorPlace = {
  kind: "chamber" | "clinic";
  /** Practice location id (chamber) or association id (clinic), as /book takes them. */
  id: string;
  name: string;
  clinic: { name: string; slug: string } | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pinCode: string;
  mapsUrl: string | null;
  /** "Mon, Wed, Fri · 10:00–13:00", or null when no weekly hours are set. */
  hours: string | null;
  feePaise: number | null;
  bookable: boolean;
};

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type Slot = { day: number; start: string; end: string };

function slotsOf(value: unknown): Slot[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (s): s is Slot =>
      !!s &&
      typeof s === "object" &&
      typeof (s as Slot).day === "number" &&
      typeof (s as Slot).start === "string" &&
      typeof (s as Slot).end === "string",
  );
}

/** Short weekly hours: days in week order, with the time when every day shares it. */
export function summarizeWeeklyHours(value: unknown): string | null {
  const slots = slotsOf(value);
  if (slots.length === 0) return null;
  const days = [...new Set(slots.map((s) => s.day))].sort(
    (a, b) => ((a + 6) % 7) - ((b + 6) % 7),
  );
  const ranges = new Set(slots.map((s) => `${s.start}–${s.end}`));
  const dayText = runs(days);
  return ranges.size === 1 ? `${dayText} · ${[...ranges][0]}` : dayText;
}

/** Mon–Fri for consecutive days (Monday first), commas otherwise. */
function runs(days: number[]): string {
  const order = days.map((d) => (d + 6) % 7); // Monday = 0
  const parts: string[] = [];
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && order[j + 1] === order[j]! + 1) j += 1;
    const from = DAY[(order[i]! + 1) % 7]!;
    const to = DAY[(order[j]! + 1) % 7]!;
    parts.push(j - i >= 2 ? `${from}–${to}` : j > i ? `${from}, ${to}` : from);
    i = j + 1;
  }
  return parts.join(", ");
}

/**
 * Every place the doctor practises: their own chambers first, then the
 * clinics they are actively linked to (approved clinics, open branches).
 */
export async function listDoctorPlaces(
  db: PrismaClient,
  doctorId: string,
): Promise<DoctorPlace[]> {
  const doctor = await db.doctorProfile.findUnique({
    where: { id: doctorId },
    select: {
      consultationFeePaise: true,
      weeklyAvailability: true,
      locations: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      associations: {
        where: {
          status: "ACTIVE",
          clinic: { verificationStatus: "APPROVED" },
          branch: { isActive: true },
        },
        orderBy: { activatedAt: "asc" },
        select: {
          id: true,
          feeOverridePaise: true,
          clinic: { select: { name: true, slug: true } },
          branch: true,
          permissions: { select: { canReceiveBookings: true } },
          schedules: {
            where: { isActive: true },
            take: 1,
            select: { weeklyAvailability: true },
          },
        },
      },
    },
  });
  if (!doctor) return [];
  const chamberHours = summarizeWeeklyHours(doctor.weeklyAvailability);
  const chambers: DoctorPlace[] = doctor.locations.map((l) => ({
    kind: "chamber",
    id: l.id,
    name: l.name,
    clinic: null,
    addressLine1: l.addressLine1,
    addressLine2: l.addressLine2,
    city: l.city,
    state: l.state,
    pinCode: l.pinCode,
    mapsUrl:
      l.googleMapsUrl ||
      (l.latitude != null && l.longitude != null
        ? `https://www.google.com/maps/dir/?api=1&destination=${l.latitude},${l.longitude}`
        : null),
    hours: chamberHours,
    feePaise: doctor.consultationFeePaise,
    bookable: true,
  }));
  const clinics: DoctorPlace[] = doctor.associations.map((a) => ({
    kind: "clinic",
    id: a.id,
    name: a.branch.name,
    clinic: { name: a.clinic.name, slug: a.clinic.slug },
    addressLine1: a.branch.addressLine1,
    addressLine2: a.branch.addressLine2,
    city: a.branch.city,
    state: a.branch.state,
    pinCode: a.branch.pinCode,
    mapsUrl:
      a.branch.googleMapsUrl ||
      (a.branch.latitude != null && a.branch.longitude != null
        ? `https://www.google.com/maps/dir/?api=1&destination=${a.branch.latitude},${a.branch.longitude}`
        : null),
    hours: summarizeWeeklyHours(a.schedules[0]?.weeklyAvailability),
    feePaise: a.feeOverridePaise ?? doctor.consultationFeePaise,
    bookable: Boolean(
      a.permissions?.canReceiveBookings && a.schedules.length > 0,
    ),
  }));
  return [...chambers, ...clinics];
}
