import type { AppointmentStatus, Prisma, PrismaClient } from "@docbook/database";

const OPEN: AppointmentStatus[] = ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"];
/** Older ones stay as they are, so the list never becomes a long backlog. */
const DAYS = 90;

export type UnmarkedVisit = {
  id: string;
  startsAt: string;
  patientName: string;
  doctorName: string;
};

/** Past visits nobody marked as attended or missed, newest first. */
export async function loadUnmarkedVisits(
  db: PrismaClient,
  scope: Prisma.AppointmentWhereInput,
  { now = new Date(), take = 10 }: { now?: Date; take?: number } = {},
): Promise<{ rows: UnmarkedVisit[]; total: number }> {
  const where: Prisma.AppointmentWhereInput = {
    ...scope,
    status: { in: OPEN },
    // Same hour of grace as the patient's own list (visitIsOver).
    endsAt: { lte: new Date(now.getTime() - 3_600_000), gte: new Date(now.getTime() - DAYS * 86_400_000) },
  };
  const [rows, total] = await Promise.all([
    db.appointment.findMany({
      where,
      orderBy: { startsAt: "desc" },
      take,
      select: {
        id: true,
        startsAt: true,
        patient: { select: { name: true } },
        familyMember: { select: { fullName: true } },
        doctor: { select: { displayName: true, slug: true } },
      },
    }),
    db.appointment.count({ where }),
  ]);
  return {
    total,
    rows: rows.map((r) => ({
      id: r.id,
      startsAt: r.startsAt.toISOString(),
      patientName: r.familyMember?.fullName ?? r.patient.name,
      doctorName: r.doctor.displayName ?? r.doctor.slug,
    })),
  };
}
