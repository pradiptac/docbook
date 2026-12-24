import type { Prisma, PrismaClient } from "@docbook/database";
import type { ClinicSearchQuery, DoctorSearchQuery } from "@docbook/validation";
import { listAvailableSlots } from "../appointments/service";
import { utcToIstParts } from "../appointments/time";
import { specialitySlugsForText } from "../assistant/parse";
import { findHealthConcernForText } from "./health-concerns";

const doctorCardInclude = {
  specialities: { include: { speciality: true } },
  locations: {
    orderBy: [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }],
  },
} satisfies Prisma.DoctorProfileInclude;

/** Search rows also carry the clinics a doctor is linked to (their other places). */
const doctorSearchInclude = {
  ...doctorCardInclude,
  associations: {
    where: {
      status: "ACTIVE" as const,
      clinic: { verificationStatus: "APPROVED" as const },
      branch: { isActive: true },
    },
    orderBy: { activatedAt: "asc" as const },
    select: {
      branch: { select: { id: true, name: true, city: true, state: true } },
      clinic: { select: { name: true } },
    },
  },
} satisfies Prisma.DoctorProfileInclude;

type DoctorSearchRow = Prisma.DoctorProfileGetPayload<{ include: typeof doctorSearchInclude }>;

export type DoctorCard = Prisma.DoctorProfileGetPayload<{
  include: typeof doctorCardInclude;
}>;

function nextIsoDates(count: number, now = new Date()): string[] {
  const out: string[] = [];
  // Start at today: the slot engine drops past times and the notice window.
  for (let i = 0; i <= 21 && out.length < count; i++) {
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
  days = 5,
): Promise<string | null> {
  const locationId = doctor.locations[0]?.id;
  if (
    !locationId &&
    (!doctor.weeklyAvailability || doctor.locations.length === 0)
  ) {
    return null;
  }
  if (!doctor.locations[0]) return null;

  for (const date of nextIsoDates(days, now)) {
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

const AVAILABLE_WINDOW_DAYS = { today: 1, tomorrow: 2, week: 7 } as const;
/** Most doctors checked for an availability filter (each needs slot lookups). */
const AVAILABLE_SCAN_LIMIT = 60;

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i] as T);
      }
    }),
  );
  return out;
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
  /** Completed visits and consults; null below the badge minimum. */
  consultsDone?: number | null;
  /** Typical minutes to accept an instant consult; null below the badge minimum. */
  responseMin?: number | null;
  /** Paid placement: "sponsored" (view package) or "featured" (promoted); null otherwise. */
  placement?: "sponsored" | "featured" | null;
  /** Sponsored campaign shown (for reach counting). */
  campaignId?: string | null;
};

/**
 * Free-text `q`: a doctor matches on name ("Dr." prefix ignored), on a
 * speciality name or slug containing the text, or on a speciality implied by
 * lay terms ("cardiologist", "skin doctor", "dentist"), or on the speciality
 * of an admin-managed problem / body area ("daant dard", "back pain").
 */
function doctorTextMatch(
  q: string,
  extraSlugs: string[] = [],
): Prisma.DoctorProfileWhereInput[] {
  const text = q.trim();
  const name = text.replace(/^dr\.?\s+/i, "").trim() || text;
  const slugs = [...new Set([...specialitySlugsForText(text), ...extraSlugs])];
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
  /** Problem or body area read from `q`, when one matched. */
  matchedConcern?: {
    slug: string;
    name: string;
    speciality: { slug: string; name: string };
  } | null;
}> {
  const where: Prisma.DoctorProfileWhereInput = {
    verificationStatus: "APPROVED",
    isDemo: false,
  };

  let matchedConcern: {
    slug: string;
    name: string;
    speciality: { slug: string; name: string };
  } | null = null;
  if (query.q) {
    const concern = await findHealthConcernForText(db, query.q);
    if (concern) {
      matchedConcern = { slug: concern.slug, name: concern.name, speciality: concern.speciality };
    }
    where.OR = doctorTextMatch(query.q, concern ? [concern.speciality.slug] : []);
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
  // A doctor practises in a city through their own chamber or a clinic they
  // are linked to, so either counts.
  let placeFilter: Prisma.DoctorProfileWhereInput | null = null;
  if (query.city || query.state) {
    const place = {
      ...(query.city
        ? { city: { equals: query.city, mode: "insensitive" as const } }
        : {}),
      ...(query.state
        ? { state: { equals: query.state, mode: "insensitive" as const } }
        : {}),
    };
    placeFilter = {
      OR: [
        { locations: { some: place } },
        {
          associations: {
            some: {
              status: "ACTIVE",
              clinic: { verificationStatus: "APPROVED" },
              branch: { ...place, isActive: true },
            },
          },
        },
      ],
    };
  }

  if (query.maxFeePaise != null) {
    where.consultationFeePaise = { lte: query.maxFeePaise };
  }
  if (query.video) where.offersTelemedicine = true;
  if (query.homeVisit) {
    where.offersHomeVisits = true;
    where.homeVisitPincodes = { isEmpty: false };
  }
  if (query.gender) where.gender = query.gender;
  if (query.language) {
    const lang = query.language.trim();
    const titled = lang.charAt(0).toUpperCase() + lang.slice(1).toLowerCase();
    where.languages = { hasSome: [...new Set([lang, titled, lang.toLowerCase()])] };
  }
  if (query.minRating != null) {
    where.averageRating = { gte: query.minRating };
  }
  if (query.insurer) {
    where.AND = [
      {
        OR: [
          { acceptedInsurerIds: { has: query.insurer } },
          {
            associations: {
              some: {
                status: "ACTIVE",
                clinic: { acceptedInsurerIds: { has: query.insurer } },
              },
            },
          },
        ],
      },
    ];
  }
  if (placeFilter) {
    where.AND = [...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []), placeFilter];
  }

  const orderBy: Prisma.DoctorProfileOrderByWithRelationInput[] = [
    { isFeatured: "desc" },
    { promoteRank: "asc" },
    { displayName: "asc" },
  ];
  const now = new Date();
  const offset = query.offset ?? 0;
  const nextMap = new Map<string, string | null>();
  let total: number;
  let rows: DoctorSearchRow[];

  if (query.available) {
    // Availability needs the slot engine per doctor, so scan a bounded
    // candidate set, keep doctors with a slot inside the window, then page.
    const days = AVAILABLE_WINDOW_DAYS[query.available];
    const candidates = await db.doctorProfile.findMany({
      where,
      include: doctorSearchInclude,
      orderBy,
      take: AVAILABLE_SCAN_LIMIT,
    });
    const nexts = await mapWithConcurrency(candidates, 8, (doctor) =>
      findNextAvailableSlot(db, doctor, now, days),
    );
    const matching = candidates.filter((doctor, i) => {
      const next = nexts[i] ?? null;
      nextMap.set(doctor.id, next);
      return next != null;
    });
    total = matching.length;
    rows = matching.slice(offset, offset + query.limit);
  } else {
    [total, rows] = await Promise.all([
      db.doctorProfile.count({ where }),
      db.doctorProfile.findMany({
        where,
        include: doctorSearchInclude,
        orderBy,
        take: query.limit,
        skip: offset,
      }),
    ]);

    // Next-available is expensive (slot engine per doctor). Compute only for a
    // small page so discovery stays fast under many APPROVED profiles.
    await Promise.all(
      rows.slice(0, 5).map(async (doctor) => {
        nextMap.set(doctor.id, await findNextAvailableSlot(db, doctor, now));
      }),
    );
  }

  // Sponsored listings (view packages): up to N at the top of the first page,
  // only doctors who also match every filter, always labelled "Sponsored".
  const sponsoredFor = new Map<string, string>();
  if (offset === 0 && !query.available) {
    const { getLabsConfig } = await import("../labs/config");
    const config = await getLabsConfig(db).catch(() => null);
    if (config?.reachEnabled) {
      const { pickSponsored } = await import("../reach/campaigns");
      const picks = await pickSponsored(db, { city: query.city ?? null, specialitySlug: query.speciality ?? null }, config.reachSlots, now).catch(() => []);
      if (picks.length) {
        const sponsoredRows = await db.doctorProfile.findMany({
          where: { AND: [where, { id: { in: picks.map((p) => p.doctorProfileId) } }] },
          include: doctorSearchInclude,
        });
        const ordered = picks
          .map((p) => sponsoredRows.find((r) => r.id === p.doctorProfileId))
          .filter((r): r is DoctorSearchRow => Boolean(r));
        for (const r of ordered) sponsoredFor.set(r.id, picks.find((p) => p.doctorProfileId === r.id)!.campaignId);
        if (ordered.length) {
          rows = [...ordered, ...rows.filter((r) => !sponsoredFor.has(r.id))];
          await Promise.all(
            ordered.filter((d) => !nextMap.has(d.id)).map(async (doctor) => {
              nextMap.set(doctor.id, await findNextAvailableSlot(db, doctor, now));
            }),
          );
        }
      }
    }
  }

  const { getDoctorConsultBadges } = await import("../instant-consult/service");
  const badges = await getDoctorConsultBadges(
    db,
    rows.map((r) => r.id),
  ).catch(() => new Map<string, { consultsDone: number | null; responseMin: number | null }>());
  const results = rows.map((doctor) => {
    // Own chambers first, then linked clinics; a city search shows the place in that city.
    const places = [
      ...doctor.locations.map((l) => ({ id: l.id, name: l.name, city: l.city, state: l.state })),
      ...doctor.associations.map((a) => ({
        id: a.branch.id,
        name: a.clinic.name,
        city: a.branch.city,
        state: a.branch.state,
      })),
    ];
    const wanted = query.city?.trim().toLowerCase();
    const primary = (wanted && places.find((p) => p.city.toLowerCase() === wanted)) || places[0] || null;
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
      /** Own chambers plus linked clinics. */
      placeCount: places.length,
      nextAvailableAt: nextMap.get(doctor.id) ?? null,
      consultsDone: badges.get(doctor.id)?.consultsDone ?? null,
      responseMin: badges.get(doctor.id)?.responseMin ?? null,
      placement: sponsoredFor.has(doctor.id) ? ("sponsored" as const) : promotedActive ? ("featured" as const) : null,
      campaignId: sponsoredFor.get(doctor.id) ?? null,
    };
  });

  return {
    results,
    total,
    limit: query.limit,
    offset,
    ...(matchedConcern ? { matchedConcern } : {}),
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
    isDemo: false,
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
      doctor: { verificationStatus: "APPROVED", isDemo: false },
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
