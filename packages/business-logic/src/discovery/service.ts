import type { Prisma, PrismaClient } from "@docbook/database";
import type { ClinicSearchQuery, DoctorSearchQuery } from "@docbook/validation";
import { listAvailableSlots } from "../appointments/service";
import { utcToIstParts } from "../appointments/time";
import { specialitySlugsForText } from "../assistant/parse";

const doctorCardInclude = {
  specialities: { include: { speciality: true } },
  locations: {
    orderBy: [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }],
  },
} satisfies Prisma.DoctorProfileInclude;

export type DoctorCard = Prisma.DoctorProfileGetPayload<{
  include: typeof doctorCardInclude;
}>;

function nextIsoDates(count: number, now = new Date()): string[] {
  const out: string[] = [];
  for (let i = 1; i <= 21 && out.length < count; i++) {
    const probe = new Date(now.getTime() + i * 86400_000);
    const parts = utcToIstParts(probe);
    const iso = `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
    if (!out.includes(iso)) out.push(iso);
  }
  return out;
}

export async function findNextAvailableSlot(
  db: PrismaClient,
  doctor: DoctorCard,
  now = new Date(),
): Promise<string | null> {
  const locationId = doctor.locations[0]?.id;
  if (
    !locationId &&
    (!doctor.weeklyAvailability || doctor.locations.length === 0)
  ) {
    return null;
  }
  if (!doctor.locations[0]) return null;

  for (const date of nextIsoDates(5, now)) {
    try {
      const avail = await listAvailableSlots(db, {
        doctorSlug: doctor.slug,
        date,
        locationId: doctor.locations[0].id,
      });
      if (avail.slots[0]) return avail.slots[0].startsAt;
    } catch {
      // Doctor may lack weekly hours; skip.
    }
  }
  return null;
}

export type DoctorSearchResult = {
  id: string;
  slug: string;
  displayName: string | null;
  yearsExperience: number | null;
  consultationFeePaise: number | null;
  verificationStatus: string;
  averageRating: number | null;
  reviewCount: number;
  specialities: Array<{ id: string; name: string; slug: string }>;
  primaryLocation: {
    id: string;
    name: string;
    city: string;
    state: string;
  } | null;
  nextAvailableAt: string | null;
};

/**
 * Free-text `q`: a doctor matches on name ("Dr." prefix ignored), on a
 * speciality name or slug containing the text, or on a speciality implied by
 * lay terms ("cardiologist", "skin doctor", "dentist").
 */
function doctorTextMatch(q: string): Prisma.DoctorProfileWhereInput[] {
  const text = q.trim();
  const name = text.replace(/^dr\.?\s+/i, "").trim() || text;
  const slugs = specialitySlugsForText(text);
  const specialityOr: Prisma.SpecialityWhereInput[] = [
    { name: { contains: text, mode: "insensitive" } },
    { slug: { contains: text.toLowerCase().replace(/\s+/g, "-") } },
  ];
  if (slugs.length) specialityOr.push({ slug: { in: slugs } });
  return [
    { displayName: { contains: name, mode: "insensitive" } },
    { specialities: { some: { speciality: { OR: specialityOr } } } },
  ];
}

export async function searchDoctors(
  db: PrismaClient,
  query: DoctorSearchQuery,
): Promise<{
  results: DoctorSearchResult[];
  total: number;
  limit: number;
  offset: number;
}> {
  const where: Prisma.DoctorProfileWhereInput = {
    verificationStatus: "APPROVED",
  };

  if (query.q) {
    where.OR = doctorTextMatch(query.q);
  }
  if (query.speciality) {
    where.specialities = {
      some: {
        speciality: {
          OR: [
            { slug: query.speciality },
            { name: { equals: query.speciality, mode: "insensitive" } },
          ],
        },
      },
    };
  }
  if (query.city || query.state) {
    where.locations = {
      some: {
        ...(query.city
          ? { city: { equals: query.city, mode: "insensitive" } }
          : {}),
        ...(query.state
          ? { state: { equals: query.state, mode: "insensitive" } }
          : {}),
      },
    };
  }

  const now = new Date();
  const [total, rows] = await Promise.all([
    db.doctorProfile.count({ where }),
    db.doctorProfile.findMany({
      where,
      include: doctorCardInclude,
      orderBy: [
        { isFeatured: "desc" },
        { promoteRank: "asc" },
        { displayName: "asc" },
      ],
      take: query.limit,
      skip: query.offset ?? 0,
    }),
  ]);

  // Next-available is expensive (slot engine per doctor). Compute only for a
  // small page so discovery stays fast under many APPROVED profiles.
  const withNext = rows.slice(0, 5);
  const nextMap = new Map<string, string | null>();
  await Promise.all(
    withNext.map(async (doctor) => {
      nextMap.set(doctor.id, await findNextAvailableSlot(db, doctor));
    }),
  );

  const results = rows.map((doctor) => {
    const primary = doctor.locations[0] ?? null;
    const promotedActive =
      doctor.isFeatured &&
      (!doctor.promotedUntil ||
        doctor.promotedUntil.getTime() >= now.getTime());
    return {
      id: doctor.id,
      slug: doctor.slug,
      displayName: doctor.displayName,
      yearsExperience: doctor.yearsExperience,
      consultationFeePaise: doctor.consultationFeePaise,
      verificationStatus: doctor.verificationStatus,
      averageRating: doctor.averageRating,
      reviewCount: doctor.reviewCount,
      isFeatured: promotedActive,
      promoteRank: doctor.promoteRank,
      specialities: doctor.specialities.map((s) => ({
        id: s.speciality.id,
        name: s.speciality.name,
        slug: s.speciality.slug,
      })),
      primaryLocation: primary
        ? {
            id: primary.id,
            name: primary.name,
            city: primary.city,
            state: primary.state,
          }
        : null,
      nextAvailableAt: nextMap.get(doctor.id) ?? null,
    };
  });

  return {
    results,
    total,
    limit: query.limit,
    offset: query.offset ?? 0,
  };
}

export type ClinicSearchResult = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  verificationStatus: string;
  averageRating: number | null;
  reviewCount: number;
  primaryBranch: {
    id: string;
    name: string;
    city: string;
    state: string;
  } | null;
  branchCount: number;
};

export async function searchClinics(
  db: PrismaClient,
  query: ClinicSearchQuery,
): Promise<{
  results: ClinicSearchResult[];
  total: number;
  limit: number;
  offset: number;
}> {
  const where: Prisma.ClinicWhereInput = {
    verificationStatus: "APPROVED",
  };
  if (query.q) {
    where.name = { contains: query.q, mode: "insensitive" };
  }
  if (query.city || query.state) {
    where.branches = {
      some: {
        isActive: true,
        ...(query.city
          ? { city: { equals: query.city, mode: "insensitive" } }
          : {}),
        ...(query.state
          ? { state: { equals: query.state, mode: "insensitive" } }
          : {}),
      },
    };
  }

  const [total, rows] = await Promise.all([
    db.clinic.count({ where }),
    db.clinic.findMany({
      where,
      include: {
        branches: {
          where: { isActive: true },
          orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
        },
      },
      orderBy: [{ name: "asc" }],
      take: query.limit,
      skip: query.offset ?? 0,
    }),
  ]);

  const results = rows.map((clinic) => {
    const primary = clinic.branches[0] ?? null;
    return {
      id: clinic.id,
      slug: clinic.slug,
      name: clinic.name,
      description: clinic.description,
      verificationStatus: clinic.verificationStatus,
      averageRating: clinic.averageRating,
      reviewCount: clinic.reviewCount,
      primaryBranch: primary
        ? {
            id: primary.id,
            name: primary.name,
            city: primary.city,
            state: primary.state,
          }
        : null,
      branchCount: clinic.branches.length,
    };
  });

  return {
    results,
    total,
    limit: query.limit,
    offset: query.offset ?? 0,
  };
}

export async function listClinicBookableDoctors(
  db: PrismaClient,
  clinicSlug: string,
) {
  const clinic = await db.clinic.findFirst({
    where: { slug: clinicSlug, verificationStatus: "APPROVED" },
    select: { id: true },
  });
  if (!clinic) return [];

  const associations = await db.clinicDoctorAssociation.findMany({
    where: {
      clinicId: clinic.id,
      status: "ACTIVE",
      permissions: { canReceiveBookings: true },
      doctor: { verificationStatus: "APPROVED" },
    },
    include: {
      branch: true,
      doctor: {
        include: {
          specialities: { include: { speciality: true } },
        },
      },
      schedules: { where: { isActive: true }, take: 1 },
    },
    orderBy: { activatedAt: "desc" },
  });

  return associations.map((a) => ({
    associationId: a.id,
    branch: {
      id: a.branch.id,
      name: a.branch.name,
      city: a.branch.city,
      state: a.branch.state,
      slug: a.branch.slug,
    },
    doctor: {
      id: a.doctor.id,
      slug: a.doctor.slug,
      displayName: a.doctor.displayName,
      consultationFeePaise: a.doctor.consultationFeePaise,
      averageRating: a.doctor.averageRating,
      reviewCount: a.doctor.reviewCount,
      specialities: a.doctor.specialities.map((s) => ({
        id: s.speciality.id,
        name: s.speciality.name,
        slug: s.speciality.slug,
      })),
    },
    hasSchedule: Boolean(
      a.schedules[0]?.weeklyAvailability ?? a.doctor.weeklyAvailability,
    ),
  }));
}
