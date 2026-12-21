import type { AppointmentStatus, Prisma, PrismaClient } from "@docbook/database";

/** Bookings that still lie ahead and are not cancelled. */
export const UPCOMING_STATUSES: AppointmentStatus[] = ["PENDING_CONFIRMATION", "CONFIRMED"];

const upcomingSelect = {
  id: true,
  startsAt: true,
  status: true,
  modality: true,
  patientUserId: true,
  familyMemberId: true,
  patient: { select: { name: true } },
  familyMember: { select: { fullName: true } },
  doctor: { select: { displayName: true, slug: true } },
  practiceLocation: { select: { name: true } },
  clinicBranch: { select: { name: true, clinic: { select: { name: true } } } },
} satisfies Prisma.AppointmentSelect;

export type UpcomingBooking = Prisma.AppointmentGetPayload<{ select: typeof upcomingSelect }>;

export type UpcomingDay = { key: string; label: string; rows: UpcomingBooking[] };

const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
const dayLabelFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });

/**
 * Bookings from tomorrow (IST) for the next `days` days, grouped by day.
 * `scope` narrows to one doctor or one clinic.
 */
export async function loadUpcomingBookings(
  db: PrismaClient,
  scope: Prisma.AppointmentWhereInput,
  { todayIst, days = 7, take = 12 }: { todayIst: string; days?: number; take?: number },
): Promise<{ days: UpcomingDay[]; total: number; shown: number }> {
  const from = new Date(`${todayIst}T00:00:00+05:30`);
  from.setUTCDate(from.getUTCDate() + 1);
  const to = new Date(from.getTime() + days * 86_400_000);
  const where: Prisma.AppointmentWhereInput = {
    ...scope,
    status: { in: UPCOMING_STATUSES },
    startsAt: { gte: from, lt: to },
  };
  const [rows, total] = await Promise.all([
    db.appointment.findMany({ where, orderBy: { startsAt: "asc" }, take, select: upcomingSelect }),
    db.appointment.count({ where }),
  ]);
  const grouped: UpcomingDay[] = [];
  for (const r of rows) {
    const key = dayKeyFmt.format(r.startsAt);
    let day = grouped.find((d) => d.key === key);
    if (!day) {
      day = { key, label: dayLabelFmt.format(r.startsAt), rows: [] };
      grouped.push(day);
    }
    day.rows.push(r);
  }
  return { days: grouped, total, shown: rows.length };
}
