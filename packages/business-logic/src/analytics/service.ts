import type { AppointmentStatus, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getEntitlements } from "../subscriptions/service";
import { utcToIstParts } from "../appointments/time";

function istDayKey(d: Date): string {
  const p = utcToIstParts(d);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

function lastNIstDays(n: number, now = new Date()): string[] {
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const probe = new Date(now.getTime() - i * 86400_000);
    keys.push(istDayKey(probe));
  }
  return keys;
}

async function appointmentSeries(
  db: PrismaClient,
  where: {
    doctorProfileId?: string;
    clinicBranchId?: { in: string[] };
  },
  days: number,
) {
  const since = new Date(Date.now() - days * 86400_000);
  const rows = await db.appointment.findMany({
    where: {
      ...where,
      createdAt: { gte: since },
      status: {
        in: [
          "CONFIRMED",
          "CHECKED_IN",
          "IN_CONSULTATION",
          "COMPLETED",
          "NO_SHOW",
          "CANCELLED",
        ],
      },
    },
    select: { createdAt: true, status: true },
  });

  const dayKeys = lastNIstDays(days);
  const byDay = Object.fromEntries(dayKeys.map((k) => [k, 0])) as Record<
    string,
    number
  >;
  const byStatus: Partial<Record<AppointmentStatus, number>> = {};

  for (const row of rows) {
    const key = istDayKey(row.createdAt);
    if (key in byDay) byDay[key]! += 1;
    byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
  }

  return {
    days: dayKeys.map((date) => ({ date, count: byDay[date] ?? 0 })),
    byStatus,
    total: rows.length,
  };
}

/** Bookings made through the booking widget, and the sites they came from. */
async function channelCounts(
  db: PrismaClient,
  where: { doctorProfileId?: string; clinicBranchId?: { in: string[] } },
  days: number,
): Promise<{ embed: number; sites: { host: string; count: number }[] }> {
  const rows = await db.appointment.findMany({
    where: {
      ...where,
      bookingChannel: "embed",
      createdAt: { gte: new Date(Date.now() - days * 86400_000) },
      status: { notIn: ["HELD", "EXPIRED"] },
    },
    select: { bookingChannelRef: true },
    take: 5000,
  });
  const sites = new Map<string, number>();
  for (const r of rows) {
    const host = r.bookingChannelRef || "unknown";
    sites.set(host, (sites.get(host) ?? 0) + 1);
  }
  return {
    embed: rows.length,
    sites: [...sites.entries()].map(([host, count]) => ({ host, count })).sort((a, b) => b.count - a.count).slice(0, 10),
  };
}

export async function getDoctorAnalytics(db: PrismaClient, doctorUserId: string) {
  const doctor = await db.doctorProfile.findUnique({
    where: { userId: doctorUserId },
    select: { id: true, displayName: true, slug: true },
  });
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  }

  const [series, entitlements, walkIns, embed] = await Promise.all([
    appointmentSeries(db, { doctorProfileId: doctor.id }, 14),
    getEntitlements(db, { kind: "doctor", doctorProfileId: doctor.id }),
    db.appointment.count({
      where: {
        doctorProfileId: doctor.id,
        source: "WALK_IN",
        createdAt: { gte: new Date(Date.now() - 14 * 86400_000) },
      },
    }),
    channelCounts(db, { doctorProfileId: doctor.id }, 14),
  ]);

  return {
    scope: "doctor" as const,
    doctor,
    series,
    walkInsLast14Days: walkIns,
    embedBookingsLast14Days: embed.embed,
    embedSites: embed.sites,
    plan: entitlements.plan
      ? { code: entitlements.plan.code, name: entitlements.plan.name }
      : null,
    entitlements: entitlements.entitlements,
  };
}

export async function getClinicAnalytics(db: PrismaClient, clinicUserId: string) {
  const membership = await db.clinicMembership.findFirst({
    where: { userId: clinicUserId },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) {
    throw new AuthorizationError(
      "CLINIC_NOT_FOUND",
      "Clinic membership not found.",
      404,
    );
  }

  const clinic = await db.clinic.findUnique({
    where: { id: membership.clinicId },
    include: {
      branches: { orderBy: [{ isPrimary: "desc" }, { name: "asc" }] },
    },
  });

  if (!clinic) {
    throw new AuthorizationError(
      "CLINIC_NOT_FOUND",
      "Clinic not found.",
      404,
    );
  }

  const branchIds = clinic.branches.map((b) => b.id);
  const embed = await channelCounts(db, { clinicBranchId: { in: branchIds } }, 14);
  const [series, entitlements, walkIns, byBranch] = await Promise.all([
    appointmentSeries(
      db,
      { clinicBranchId: { in: branchIds } },
      14,
    ),
    getEntitlements(db, { kind: "clinic", clinicId: clinic.id }),
    db.appointment.count({
      where: {
        clinicBranchId: { in: branchIds },
        source: "WALK_IN",
        createdAt: { gte: new Date(Date.now() - 14 * 86400_000) },
      },
    }),
    Promise.all(
      clinic.branches.map(async (b) => ({
        id: b.id,
        name: b.name,
        count: await db.appointment.count({
          where: {
            clinicBranchId: b.id,
            createdAt: { gte: new Date(Date.now() - 14 * 86400_000) },
            status: {
              in: [
                "CONFIRMED",
                "CHECKED_IN",
                "IN_CONSULTATION",
                "COMPLETED",
                "NO_SHOW",
                "CANCELLED",
              ],
            },
          },
        }),
      })),
    ),
  ]);

  return {
    scope: "clinic" as const,
    clinic: { id: clinic.id, name: clinic.name, slug: clinic.slug },
    series,
    walkInsLast14Days: walkIns,
    embedBookingsLast14Days: embed.embed,
    embedSites: embed.sites,
    byBranch,
    plan: entitlements.plan
      ? { code: entitlements.plan.code, name: entitlements.plan.name }
      : null,
    entitlements: entitlements.entitlements,
  };
}

export async function getPlatformAnalytics(db: PrismaClient) {
  const since = new Date(Date.now() - 14 * 86400_000);
  const [seriesRows, statusGroups, specialityRows, payments, channels] =
    await Promise.all([
      db.appointment.findMany({
        where: {
          createdAt: { gte: since },
          status: {
            in: [
              "CONFIRMED",
              "CHECKED_IN",
              "IN_CONSULTATION",
              "COMPLETED",
              "NO_SHOW",
              "CANCELLED",
            ],
          },
        },
        select: { createdAt: true, status: true },
      }),
      db.appointment.groupBy({
        by: ["status"],
        where: { createdAt: { gte: since } },
        _count: { _all: true },
      }),
      db.doctorSpeciality.findMany({
        where: {
          doctor: { verificationStatus: "APPROVED" },
        },
        select: {
          speciality: { select: { name: true, slug: true } },
        },
      }),
      db.payment.groupBy({
        by: ["status"],
        where: { createdAt: { gte: since } },
        _count: { _all: true },
        _sum: { amountPaise: true },
      }),
      db.appointment.groupBy({
        by: ["bookingChannel"],
        where: { createdAt: { gte: since }, status: { notIn: ["HELD", "EXPIRED"] } },
        _count: { _all: true },
      }),
    ]);

  const dayKeys = lastNIstDays(14);
  const byDay = Object.fromEntries(dayKeys.map((k) => [k, 0])) as Record<
    string,
    number
  >;
  for (const row of seriesRows) {
    const key = istDayKey(row.createdAt);
    if (key in byDay) byDay[key]! += 1;
  }

  const specialityCounts = new Map<string, { name: string; count: number }>();
  for (const row of specialityRows) {
    const slug = row.speciality.slug;
    const cur = specialityCounts.get(slug) ?? {
      name: row.speciality.name,
      count: 0,
    };
    cur.count += 1;
    specialityCounts.set(slug, cur);
  }

  return {
    scope: "platform" as const,
    series: {
      days: dayKeys.map((date) => ({ date, count: byDay[date] ?? 0 })),
      total: seriesRows.length,
      byStatus: Object.fromEntries(
        statusGroups.map((g) => [g.status, g._count._all]),
      ),
    },
    topSpecialities: [...specialityCounts.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    bookingsByChannel: channels.map((c) => ({ channel: c.bookingChannel ?? "docbook", count: c._count._all })),
    payments: payments.map((p) => ({
      status: p.status,
      count: p._count._all,
      amountPaise: p._sum.amountPaise ?? 0,
    })),
  };
}
