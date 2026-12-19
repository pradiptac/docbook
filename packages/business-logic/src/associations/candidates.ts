import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "../clinics/service";
import { getDoctorByUserId } from "../doctors/service";

const MAX_RESULTS = 12;

export type ClinicCandidate = {
  slug: string;
  name: string;
  branches: Array<{ slug: string; name: string; city: string }>;
};

export type DoctorCandidate = {
  slug: string;
  name: string;
  specialities: string[];
};

function cleanTerm(q: string | null | undefined): string {
  return (q ?? "").trim().slice(0, 80);
}

/**
 * Approved, non-demo clinics with active branches that a doctor can ask to
 * join. Matches clinic name, branch name or branch city.
 */
export async function searchClinicsForDoctor(
  db: PrismaClient,
  userId: string,
  q: string | null | undefined,
): Promise<ClinicCandidate[]> {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  const term = cleanTerm(q);
  const where: Prisma.ClinicWhereInput = {
    verificationStatus: "APPROVED",
    isDemo: false,
    branches: { some: { isActive: true } },
  };
  if (term) {
    const contains = { contains: term, mode: "insensitive" as const };
    where.OR = [
      { name: contains },
      { branches: { some: { isActive: true, name: contains } } },
      { branches: { some: { isActive: true, city: contains } } },
    ];
  }
  const clinics = await db.clinic.findMany({
    where,
    orderBy: { name: "asc" },
    take: MAX_RESULTS,
    select: {
      slug: true,
      name: true,
      branches: {
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { slug: true, name: true, city: true },
      },
    },
  });
  return clinics;
}

/**
 * Approved, non-demo doctors a clinic owner can invite. Matches display
 * name, slug or speciality name.
 */
export async function searchDoctorsForClinic(
  db: PrismaClient,
  ownerUserId: string,
  q: string | null | undefined,
): Promise<DoctorCandidate[]> {
  await requireOwnedClinic(db, ownerUserId);
  const term = cleanTerm(q);
  const where: Prisma.DoctorProfileWhereInput = {
    verificationStatus: "APPROVED",
    isDemo: false,
  };
  if (term) {
    const contains = { contains: term, mode: "insensitive" as const };
    where.OR = [
      { displayName: contains },
      { slug: contains },
      { specialities: { some: { speciality: { name: contains } } } },
    ];
  }
  const doctors = await db.doctorProfile.findMany({
    where,
    orderBy: [{ displayName: "asc" }, { slug: "asc" }],
    take: MAX_RESULTS,
    select: {
      slug: true,
      displayName: true,
      specialities: { select: { speciality: { select: { name: true } } } },
    },
  });
  return doctors.map((d) => ({
    slug: d.slug,
    name: d.displayName ?? d.slug,
    specialities: d.specialities.map((s) => s.speciality.name),
  }));
}
