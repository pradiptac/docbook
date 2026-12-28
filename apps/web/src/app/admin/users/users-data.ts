import { connection } from "next/server";
import type { AppointmentStatus, UserRoleName } from "@docbook/database";
import { prisma } from "@docbook/database";
import type { Hue } from "@/lib/hues";

const DAY = 86_400_000;

/** Statuses that count as a visit once the start time has passed. */
export const VISIT_STATUSES: AppointmentStatus[] = [
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
];

/** Statuses that count as an upcoming visit when the start time is ahead. */
export const UPCOMING_STATUSES: AppointmentStatus[] = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CHECKED_IN",
];

/** Request time, read after `connection()` so renders stay pure and dynamic. */
export async function requestNow(): Promise<number> {
  await connection();
  return Date.now();
}

export type UserKpi = {
  id: string;
  label: string;
  value: number;
  hint?: string;
  tone: Hue;
  icon:
    | "users"
    | "userPlus"
    | "family"
    | "calendar"
    | "stethoscope"
    | "building"
    | "badgeCheck"
    | "clock"
    | "mail"
    | "shield";
};

const hasRole = (role: UserRoleName) => ({ roles: { some: { role } } });

/** KPI strip for the selected users tab. Counts only, never clinical data. */
export async function loadUserKpis(
  role: UserRoleName | undefined,
  now: number,
): Promise<UserKpi[]> {
  const weekAgo = new Date(now - 7 * DAY);
  const monthAgo = new Date(now - 30 * DAY);

  if (role === "PATIENT") {
    const [total, newWeek, withFamily, booked] = await Promise.all([
      prisma.user.count({ where: hasRole("PATIENT") }),
      prisma.user.count({
        where: { ...hasRole("PATIENT"), createdAt: { gte: weekAgo } },
      }),
      prisma.patientProfile.count({
        where: { familyMembers: { some: { relationship: { not: "SELF" } } } },
      }),
      prisma.user.count({
        where: {
          ...hasRole("PATIENT"),
          appointments: { some: { createdAt: { gte: monthAgo } } },
        },
      }),
    ]);
    return [
      { id: "total", label: "Total patients", value: total, tone: "sky", icon: "users" },
      { id: "new", label: "New this week", value: newWeek, tone: "mint", icon: "userPlus" },
      { id: "family", label: "With family members", value: withFamily, tone: "lavender", icon: "family" },
      { id: "booked", label: "Booked in last 30 days", value: booked, tone: "teal", icon: "calendar" },
    ];
  }

  if (role === "DOCTOR") {
    const [total, newWeek, approved, review] = await Promise.all([
      prisma.user.count({ where: hasRole("DOCTOR") }),
      prisma.user.count({
        where: { ...hasRole("DOCTOR"), createdAt: { gte: weekAgo } },
      }),
      prisma.doctorProfile.count({ where: { verificationStatus: "APPROVED" } }),
      prisma.doctorProfile.count({
        where: { verificationStatus: { in: ["PENDING", "UNDER_REVIEW"] } },
      }),
    ]);
    return [
      { id: "total", label: "Total doctors", value: total, tone: "teal", icon: "stethoscope" },
      { id: "new", label: "New this week", value: newWeek, tone: "mint", icon: "userPlus" },
      { id: "approved", label: "Approved profiles", value: approved, tone: "sky", icon: "badgeCheck" },
      { id: "review", label: "Awaiting review", value: review, tone: "amber", icon: "clock" },
    ];
  }

  if (role) {
    const LABEL: Partial<Record<UserRoleName, [string, Hue]>> = {
      CLINIC_OWNER: ["Clinic owners", "lavender"],
      CLINIC_STAFF: ["Clinic staff", "mint"],
      DOCTOR_ASSISTANT: ["Assistants", "sky"],
      SUPER_ADMIN: ["Super admins", "peach"],
      TOURISM_COORDINATOR: ["Tourism coordinators", "rose"],
      TOURISM_PARTNER: ["Travel partners", "amber"],
    };
    const [label, tone] = LABEL[role] ?? ["Users", "teal"];
    const [total, newWeek, newMonth, verified] = await Promise.all([
      prisma.user.count({ where: hasRole(role) }),
      prisma.user.count({ where: { ...hasRole(role), createdAt: { gte: weekAgo } } }),
      prisma.user.count({ where: { ...hasRole(role), createdAt: { gte: monthAgo } } }),
      prisma.user.count({ where: { ...hasRole(role), emailVerified: true } }),
    ]);
    return [
      { id: "total", label, value: total, tone, icon: role === "SUPER_ADMIN" ? "shield" : role === "TOURISM_COORDINATOR" ? "users" : "building" },
      { id: "new", label: "New this week", value: newWeek, tone: "mint", icon: "userPlus" },
      { id: "month", label: "New in last 30 days", value: newMonth, tone: "sky", icon: "calendar" },
      { id: "verified", label: "Email verified", value: verified, tone: "teal", icon: "mail" },
    ];
  }

  const [total, patients, doctors, clinicTeams] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: hasRole("PATIENT") }),
    prisma.user.count({ where: hasRole("DOCTOR") }),
    prisma.user.count({
      where: { roles: { some: { role: { in: ["CLINIC_OWNER", "CLINIC_STAFF"] } } } },
    }),
  ]);
  return [
    { id: "total", label: "All users", value: total, tone: "peach", icon: "users" },
    { id: "patients", label: "Patients", value: patients, tone: "sky", icon: "family" },
    { id: "doctors", label: "Doctors", value: doctors, tone: "teal", icon: "stethoscope" },
    { id: "clinic", label: "Clinic owners and staff", value: clinicTeams, tone: "lavender", icon: "building" },
  ];
}

export type PatientRowFacts = {
  familyCount: number;
  lastVisitAt: string | null;
  nextVisitAt: string | null;
};

/** Family count, last visit and next visit for the patients on this page. */
export async function loadPatientRowFacts(
  patients: Array<{ userId: string; patientProfileId: string | null }>,
  now: number,
): Promise<Map<string, PatientRowFacts>> {
  const out = new Map<string, PatientRowFacts>();
  if (patients.length === 0) return out;
  const userIds = patients.map((p) => p.userId);
  const profileIds = patients
    .map((p) => p.patientProfileId)
    .filter((id): id is string => Boolean(id));
  const nowDate = new Date(now);

  const [family, last, next] = await Promise.all([
    profileIds.length
      ? prisma.patientFamilyMember.groupBy({
          by: ["patientProfileId"],
          where: {
            patientProfileId: { in: profileIds },
            relationship: { not: "SELF" },
          },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    prisma.appointment.groupBy({
      by: ["patientUserId"],
      where: {
        patientUserId: { in: userIds },
        status: { in: VISIT_STATUSES },
        startsAt: { lt: nowDate },
      },
      _max: { startsAt: true },
    }),
    prisma.appointment.groupBy({
      by: ["patientUserId"],
      where: {
        patientUserId: { in: userIds },
        status: { in: UPCOMING_STATUSES },
        startsAt: { gte: nowDate },
      },
      _min: { startsAt: true },
    }),
  ]);

  const familyByProfile = new Map(
    family.map((f) => [f.patientProfileId, f._count._all]),
  );
  const lastByUser = new Map(last.map((l) => [l.patientUserId, l._max.startsAt]));
  const nextByUser = new Map(next.map((n) => [n.patientUserId, n._min.startsAt]));

  for (const p of patients) {
    out.set(p.userId, {
      familyCount: p.patientProfileId
        ? (familyByProfile.get(p.patientProfileId) ?? 0)
        : 0,
      lastVisitAt: lastByUser.get(p.userId)?.toISOString() ?? null,
      nextVisitAt: nextByUser.get(p.userId)?.toISOString() ?? null,
    });
  }
  return out;
}
