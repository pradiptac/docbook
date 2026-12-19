import type { Prisma, PrismaClient } from "@docbook/database";

/** Appointment statuses that count as a real booking for the public tally. */
const BOOKED_STATUSES = [
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
] as const;

/**
 * Below these, a number reads as "tiny" rather than reassuring, so the
 * homepage leaves that stat out (and the whole band if fewer than two pass).
 */
export const HOME_STAT_MINIMUMS = {
  doctors: 10,
  clinics: 5,
  cities: 3,
  appointments: 100,
} as const;

export type HomeStatKey = keyof typeof HOME_STAT_MINIMUMS;
export type HomeStat = { key: HomeStatKey; value: number };

export type HomeShowcaseDoctor = {
  slug: string;
  name: string;
  hasPhoto: boolean;
  speciality: string | null;
  city: string | null;
  yearsExperience: number | null;
  consultationFeePaise: number | null;
  averageRating: number | null;
  reviewCount: number;
  isFeatured: boolean;
};

const publicDoctor = {
  verificationStatus: "APPROVED",
  isDemo: false,
} satisfies Prisma.DoctorProfileWhereInput;

/** Public counts for the "in numbers" band; only stats above their minimum. */
export async function getHomeStats(db: PrismaClient): Promise<HomeStat[]> {
  const [doctors, clinics, doctorCities, branchCities, appointments] =
    await Promise.all([
      db.doctorProfile.count({ where: publicDoctor }),
      db.clinic.count({ where: { verificationStatus: "APPROVED", isDemo: false } }),
      db.doctorPracticeLocation.findMany({
        where: { doctor: publicDoctor },
        select: { city: true },
        distinct: ["city"],
      }),
      db.clinicBranch.findMany({
        where: {
          isActive: true,
          clinic: { verificationStatus: "APPROVED", isDemo: false },
        },
        select: { city: true },
        distinct: ["city"],
      }),
      db.appointment.count({
        where: { status: { in: [...BOOKED_STATUSES] }, doctor: publicDoctor },
      }),
    ]);

  const cities = new Set(
    [...doctorCities, ...branchCities]
      .map((r) => r.city.trim().toLowerCase())
      .filter(Boolean),
  ).size;

  const all: HomeStat[] = [
    { key: "doctors", value: doctors },
    { key: "clinics", value: clinics },
    { key: "cities", value: cities },
    { key: "appointments", value: appointments },
  ];
  const shown = all.filter((s) => s.value >= HOME_STAT_MINIMUMS[s.key]);
  return shown.length >= 2 ? shown : [];
}

/**
 * Doctors for the homepage carousel: active featured doctors first (by
 * promote rank), then the best-reviewed approved doctors to fill the row.
 */
export type ShowcaseFilter = {
  specialitySlug?: string | null;
  city?: string | null;
  /** Hand-picked doctors, shown in this order. */
  slugs?: string[] | null;
};

export async function getHomeShowcaseDoctors(
  db: PrismaClient,
  limit = 12,
  filter: ShowcaseFilter = {},
): Promise<HomeShowcaseDoctor[]> {
  const now = new Date();
  const scope: Prisma.DoctorProfileWhereInput = {
    ...publicDoctor,
    ...(filter.slugs?.length ? { slug: { in: filter.slugs.slice(0, 48) } } : {}),
    ...(filter.specialitySlug
      ? { specialities: { some: { speciality: { slug: filter.specialitySlug } } } }
      : {}),
    ...(filter.city
      ? { locations: { some: { city: { equals: filter.city, mode: "insensitive" } } } }
      : {}),
  };
  const select = {
    id: true,
    slug: true,
    displayName: true,
    photoObjectKey: true,
    yearsExperience: true,
    consultationFeePaise: true,
    averageRating: true,
    reviewCount: true,
    isFeatured: true,
    promotedUntil: true,
    specialities: {
      take: 1,
      select: { speciality: { select: { name: true } } },
    },
    locations: { take: 1, select: { city: true } },
  } satisfies Prisma.DoctorProfileSelect;

  const featured = await db.doctorProfile.findMany({
    where: {
      ...scope,
      isFeatured: true,
      OR: [{ promotedUntil: null }, { promotedUntil: { gte: now } }],
    },
    orderBy: [{ promoteRank: "asc" }, { displayName: "asc" }],
    take: limit,
    select,
  });
  const rest =
    featured.length < limit
      ? await db.doctorProfile.findMany({
          where: { ...scope, id: { notIn: featured.map((d) => d.id) } },
          orderBy: [
            { reviewCount: "desc" },
            { averageRating: { sort: "desc", nulls: "last" } },
            { displayName: "asc" },
          ],
          take: limit - featured.length,
          select,
        })
      : [];

  let rows = [...featured, ...rest];
  if (filter.slugs?.length) {
    const order = new Map(filter.slugs.map((slug, i) => [slug, i]));
    rows = rows.sort((a, b) => (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99));
  }
  return rows.map((d, i) => ({
    slug: d.slug,
    name: d.displayName ?? d.slug,
    hasPhoto: Boolean(d.photoObjectKey),
    speciality: d.specialities[0]?.speciality.name ?? null,
    city: d.locations[0]?.city ?? null,
    yearsExperience: d.yearsExperience,
    consultationFeePaise: d.consultationFeePaise,
    averageRating: d.reviewCount > 0 ? d.averageRating : null,
    reviewCount: d.reviewCount,
    isFeatured: i < featured.length,
  }));
}
