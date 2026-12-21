import type { FamilyRelationship } from "@docbook/database";
import { prisma } from "@docbook/database";
import {
  UPCOMING_STATUSES,
  VISIT_STATUSES,
} from "@/app/admin/users/users-data";

/**
 * Read-only patient summary for admins: counts, dates and names only.
 * Never includes clinical notes, prescriptions, records or policy numbers.
 */
export type AdminPatientSummary = {
  userId: string;
  name: string;
  email: string;
  /** Visits per IST month, oldest first, six entries. */
  visitsByMonth: Array<{ month: string; label: string; count: number }>;
  totalAppointments: number;
  lastVisitAt: string | null;
  nextVisitAt: string | null;
  familyMembers: Array<{ id: string; name: string; relationship: FamilyRelationship }>;
  insurance: { onFile: boolean; insurers: string[] };
  abha: { linked: boolean; verified: boolean };
};

const IST_OFFSET_MS = 330 * 60_000;
const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });

/** Year-month key of a date in IST, e.g. "2026-12". */
function istMonthKey(d: Date): string {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The last six IST months ending with the current one, and the UTC instant the first one starts. */
function lastSixMonths(now: Date) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const months: Array<{ month: string; label: string }> = [];
  for (let i = 5; i >= 0; i--) {
    const m = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() - i, 1));
    months.push({ month: istMonthKey(new Date(m.getTime() - IST_OFFSET_MS)), label: monthLabel.format(m) });
  }
  const first = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() - 5, 1));
  return { months, from: new Date(first.getTime() - IST_OFFSET_MS) };
}

export async function loadAdminPatientSummary(
  userId: string,
  now: Date,
): Promise<AdminPatientSummary | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      patientProfile: {
        select: {
          abhaNumber: true,
          abhaAddress: true,
          abhaLinkedAt: true,
          abhaVerified: true,
          familyMembers: {
            where: { relationship: { not: "SELF" } },
            select: { id: true, fullName: true, relationship: true },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  });
  if (!user) return null;

  const { months, from } = lastSixMonths(now);
  const [recent, total, last, next, policies] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        patientUserId: userId,
        status: { in: VISIT_STATUSES },
        startsAt: { gte: from, lt: now },
      },
      select: { startsAt: true },
    }),
    prisma.appointment.count({
      where: { patientUserId: userId, status: { notIn: ["HELD", "EXPIRED"] } },
    }),
    prisma.appointment.findFirst({
      where: { patientUserId: userId, status: { in: VISIT_STATUSES }, startsAt: { lt: now } },
      orderBy: { startsAt: "desc" },
      select: { startsAt: true },
    }),
    prisma.appointment.findFirst({
      where: { patientUserId: userId, status: { in: UPCOMING_STATUSES }, startsAt: { gte: now } },
      orderBy: { startsAt: "asc" },
      select: { startsAt: true },
    }),
    prisma.patientInsurance.findMany({
      where: { userId },
      select: { provider: { select: { name: true } } },
    }),
  ]);

  const counts = new Map<string, number>();
  for (const a of recent) {
    const key = istMonthKey(a.startsAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const profile = user.patientProfile;
  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    visitsByMonth: months.map((m) => ({ ...m, count: counts.get(m.month) ?? 0 })),
    totalAppointments: total,
    lastVisitAt: last?.startsAt.toISOString() ?? null,
    nextVisitAt: next?.startsAt.toISOString() ?? null,
    familyMembers: (profile?.familyMembers ?? []).map((f) => ({
      id: f.id,
      name: f.fullName,
      relationship: f.relationship,
    })),
    insurance: {
      onFile: policies.length > 0,
      insurers: [...new Set(policies.map((p) => p.provider.name))],
    },
    abha: {
      linked: Boolean(profile && (profile.abhaLinkedAt || profile.abhaNumber || profile.abhaAddress)),
      verified: Boolean(profile?.abhaVerified),
    },
  };
}
