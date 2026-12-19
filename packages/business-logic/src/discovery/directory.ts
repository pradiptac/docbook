import type { PrismaClient } from "@docbook/database";
import { HOUR_MS, ttlCache } from "./memo";

/**
 * Public directory read model: states → cities → specialities, with counts of
 * listed doctors and clinics. Only APPROVED, non-demo profiles are counted
 * (clinics through their active branches). Built from practice locations, so
 * a city appears once a listed doctor or clinic practises there.
 */

export type DirectoryState = { name: string; slug: string };

export type DirectoryCount = { slug: string; name: string; count: number };

export type CityHubSummary = {
  state: DirectoryState;
  city: string;
  citySlug: string;
  doctorCount: number;
  clinicCount: number;
};

export type CityHub = CityHubSummary & {
  specialities: DirectoryCount[];
  clinics: Array<{ slug: string; name: string }>;
};

export type DirectorySpeciality = {
  slug: string;
  name: string;
  doctorCount: number;
  cities: Array<{ city: string; citySlug: string; state: DirectoryState; count: number }>;
};

export type Directory = {
  cities: CityHub[];
  specialities: DirectorySpeciality[];
};

export type DirectoryDoctorRow = {
  id: string;
  verificationStatus: string;
  isDemo: boolean;
  specialities: Array<{ slug: string; name: string }>;
  locations: Array<{ city: string; state: string }>;
};

export type DirectoryClinicRow = {
  id: string;
  slug: string;
  name: string;
  verificationStatus: string;
  isDemo: boolean;
  branches: Array<{ city: string; state: string; isActive: boolean }>;
};

export type DirectoryStateRow = { name: string; slug: string; code: string | null };

/** URL segment for a city or state name ("New Delhi" → "new-delhi"). */
export function slugifyPlace(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Tidy a typed city name: trimmed, single spaces, first letters upper case. */
function tidyCity(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/(^|[\s-])(\p{Ll})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** Map a stored state (name, code or slug, any case) to the catalogue entry. */
export function resolveDirectoryState(
  raw: string,
  states: readonly DirectoryStateRow[],
): DirectoryState | null {
  const value = raw.trim();
  if (!value) return null;
  const lower = value.toLowerCase();
  const slug = slugifyPlace(value);
  const hit = states.find(
    (s) => s.name.toLowerCase() === lower || s.slug === slug || (s.code ?? "").toLowerCase() === lower,
  );
  if (hit) return { name: hit.name, slug: hit.slug };
  return slug ? { name: tidyCity(value), slug } : null;
}

const listedDoctor = (d: DirectoryDoctorRow) => d.verificationStatus === "APPROVED" && !d.isDemo;
const listedClinic = (c: DirectoryClinicRow) => c.verificationStatus === "APPROVED" && !c.isDemo;

type CityAcc = {
  state: DirectoryState;
  city: string;
  citySlug: string;
  doctors: Set<string>;
  clinics: Map<string, { slug: string; name: string }>;
  specialities: Map<string, { name: string; doctors: Set<string> }>;
};

/**
 * Pure aggregation behind the hubs. Unlisted (unapproved or demo) doctors and
 * clinics, and inactive branches, are skipped here even if the query let them
 * through, so a count can never include them.
 */
export function buildDirectory(
  doctors: readonly DirectoryDoctorRow[],
  clinics: readonly DirectoryClinicRow[],
  states: readonly DirectoryStateRow[],
): Directory {
  const cities = new Map<string, CityAcc>();
  const specs = new Map<string, { name: string; doctors: Set<string>; cities: Map<string, Set<string>> }>();

  function cityFor(rawCity: string, rawState: string): CityAcc | null {
    const state = resolveDirectoryState(rawState, states);
    const city = tidyCity(rawCity);
    const citySlug = slugifyPlace(city);
    if (!state || !citySlug) return null;
    const key = `${state.slug}/${citySlug}`;
    let acc = cities.get(key);
    if (!acc) {
      acc = { state, city, citySlug, doctors: new Set(), clinics: new Map(), specialities: new Map() };
      cities.set(key, acc);
    }
    return acc;
  }

  for (const d of doctors) {
    if (!listedDoctor(d)) continue;
    for (const loc of d.locations) {
      const acc = cityFor(loc.city, loc.state);
      if (!acc) continue;
      acc.doctors.add(d.id);
      for (const s of d.specialities) {
        const cs = acc.specialities.get(s.slug) ?? { name: s.name, doctors: new Set<string>() };
        cs.doctors.add(d.id);
        acc.specialities.set(s.slug, cs);
        const gs = specs.get(s.slug) ?? { name: s.name, doctors: new Set<string>(), cities: new Map() };
        gs.doctors.add(d.id);
        const key = `${acc.state.slug}/${acc.citySlug}`;
        const inCity = gs.cities.get(key) ?? new Set<string>();
        inCity.add(d.id);
        gs.cities.set(key, inCity);
        specs.set(s.slug, gs);
      }
    }
  }

  for (const c of clinics) {
    if (!listedClinic(c)) continue;
    for (const b of c.branches) {
      if (!b.isActive) continue;
      const acc = cityFor(b.city, b.state);
      if (!acc) continue;
      acc.clinics.set(c.id, { slug: c.slug, name: c.name });
    }
  }

  const hubs: CityHub[] = [...cities.values()]
    .map((acc) => ({
      state: acc.state,
      city: acc.city,
      citySlug: acc.citySlug,
      doctorCount: acc.doctors.size,
      clinicCount: acc.clinics.size,
      specialities: [...acc.specialities.entries()]
        .map(([slug, v]) => ({ slug, name: v.name, count: v.doctors.size }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      clinics: [...acc.clinics.values()].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 12),
    }))
    .sort((a, b) => b.doctorCount - a.doctorCount || b.clinicCount - a.clinicCount || a.city.localeCompare(b.city));

  const hubByKey = new Map(hubs.map((h) => [`${h.state.slug}/${h.citySlug}`, h]));
  const specialities: DirectorySpeciality[] = [...specs.entries()]
    .map(([slug, v]) => ({
      slug,
      name: v.name,
      doctorCount: v.doctors.size,
      cities: [...v.cities.entries()]
        .map(([key, ids]) => {
          const hub = hubByKey.get(key)!;
          return { city: hub.city, citySlug: hub.citySlug, state: hub.state, count: ids.size };
        })
        .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city)),
    }))
    .sort((a, b) => b.doctorCount - a.doctorCount || a.name.localeCompare(b.name));

  return { cities: hubs, specialities };
}

const directoryCache = ttlCache<Directory>(HOUR_MS);

async function loadDirectory(db: PrismaClient): Promise<Directory> {
  const [doctors, clinics, states] = await Promise.all([
    db.doctorProfile.findMany({
      where: { verificationStatus: "APPROVED", isDemo: false },
      select: {
        id: true,
        verificationStatus: true,
        isDemo: true,
        specialities: {
          where: { speciality: { isActive: true } },
          select: { speciality: { select: { slug: true, name: true } } },
        },
        locations: { select: { city: true, state: true } },
      },
      take: 20000,
    }),
    db.clinic.findMany({
      where: { verificationStatus: "APPROVED", isDemo: false },
      select: {
        id: true,
        slug: true,
        name: true,
        verificationStatus: true,
        isDemo: true,
        branches: { where: { isActive: true }, select: { city: true, state: true, isActive: true } },
      },
      take: 20000,
    }),
    db.indianState.findMany({ select: { name: true, slug: true, code: true } }),
  ]);
  return buildDirectory(
    doctors.map((d) => ({ ...d, specialities: d.specialities.map((s) => s.speciality) })),
    clinics,
    states,
  );
}

/** Whole directory, cached for an hour per server process. */
export async function getDirectory(db: PrismaClient): Promise<Directory> {
  return directoryCache.get("directory", () => loadDirectory(db));
}

export async function listDirectoryCities(db: PrismaClient): Promise<CityHubSummary[]> {
  const { cities } = await getDirectory(db);
  return cities.map(({ state, city, citySlug, doctorCount, clinicCount }) => ({
    state,
    city,
    citySlug,
    doctorCount,
    clinicCount,
  }));
}

export async function listDirectorySpecialities(db: PrismaClient): Promise<DirectorySpeciality[]> {
  return (await getDirectory(db)).specialities;
}

/** One city hub, or null for an unknown state/city pair. */
export async function getCityHub(
  db: PrismaClient,
  stateSlug: string,
  citySlug: string,
): Promise<CityHub | null> {
  const { cities } = await getDirectory(db);
  return cities.find((c) => c.state.slug === stateSlug && c.citySlug === citySlug) ?? null;
}
