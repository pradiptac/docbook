import type { PrismaClient } from "@docbook/database";
import { CITY_CENTRES } from "./nearest-city";

export type SearchSuggestion =
  | { kind: "speciality"; id: string; label: string; slug: string }
  | {
      kind: "concern";
      id: string;
      label: string;
      slug: string;
      speciality: string;
    }
  | {
      kind: "doctor";
      id: string;
      label: string;
      slug: string;
      detail: string | null;
    }
  | {
      kind: "clinic";
      id: string;
      label: string;
      slug: string;
      detail: string | null;
    };

/** Rank: whole text starts with the query, then a word does, then anywhere. */
function rank(label: string, q: string): number {
  const l = label.toLowerCase();
  if (l.startsWith(q)) return 0;
  if (l.split(/[\s/&,.()-]+/).some((w) => w.startsWith(q))) return 1;
  return 2;
}

/**
 * Suggestions for the home search box: the text may appear anywhere in a
 * speciality, a health concern, an approved doctor's name or an approved
 * clinic's name. Returns at most `limit` items, best matches first.
 */
export async function suggestSearch(
  db: PrismaClient,
  text: string,
  options: { limit?: number } = {},
): Promise<SearchSuggestion[]> {
  const q = text.trim().toLowerCase().slice(0, 60);
  if (q.length < 3) return [];
  const limit = Math.min(Math.max(options.limit ?? 10, 1), 20);
  const has = { contains: q, mode: "insensitive" as const };

  const [specialities, concerns, doctors, clinics] = await Promise.all([
    db.speciality.findMany({
      where: { isActive: true, name: has },
      select: { id: true, name: true, slug: true },
      take: 8,
    }),
    db.healthConcern.findMany({
      where: { name: has },
      select: {
        id: true,
        name: true,
        slug: true,
        speciality: { select: { name: true } },
      },
      take: 6,
    }),
    db.doctorProfile.findMany({
      where: {
        verificationStatus: "APPROVED",
        isDemo: false,
        OR: [{ displayName: has }, { user: { name: has } }],
      },
      select: {
        id: true,
        slug: true,
        displayName: true,
        user: { select: { name: true } },
        specialities: {
          select: { speciality: { select: { name: true } } },
          take: 1,
        },
      },
      take: 6,
    }),
    db.clinic.findMany({
      where: { verificationStatus: "APPROVED", isDemo: false, name: has },
      select: {
        id: true,
        name: true,
        slug: true,
        branches: {
          where: { isActive: true },
          select: { city: true },
          take: 1,
        },
      },
      take: 6,
    }),
  ]);

  const out: (SearchSuggestion & { r: number; o: number })[] = [
    ...specialities.map((s) => ({
      kind: "speciality" as const,
      id: s.id,
      label: s.name,
      slug: s.slug,
      r: rank(s.name, q),
      o: 0,
    })),
    ...concerns.map((c) => ({
      kind: "concern" as const,
      id: c.id,
      label: c.name,
      slug: c.slug,
      speciality: c.speciality.name,
      r: rank(c.name, q),
      o: 1,
    })),
    ...doctors.map((d) => {
      const label = d.displayName ?? d.user.name ?? d.slug;
      return {
        kind: "doctor" as const,
        id: d.id,
        label,
        slug: d.slug,
        detail: d.specialities[0]?.speciality.name ?? null,
        r: rank(label, q),
        o: 2,
      };
    }),
    ...clinics.map((c) => ({
      kind: "clinic" as const,
      id: c.id,
      label: c.name,
      slug: c.slug,
      detail: c.branches[0]?.city ?? null,
      r: rank(c.name, q),
      o: 3,
    })),
  ];
  return out
    .sort((a, b) => a.r - b.r || a.o - b.o || a.label.localeCompare(b.label))
    .slice(0, limit)
    .map(({ r: _r, o: _o, ...s }) => s as SearchSuggestion);
}

export type CitySuggestion = {
  /** What goes into the City or PIN field. */
  value: string;
  label: string;
  /** State, or the city and state for a PIN code. */
  detail: string | null;
};

/**
 * City field suggestions: cities (or PIN codes, when digits are typed) where
 * Docbook has clinics or doctor chambers, plus large Indian cities. Matches
 * anywhere in the name once 3 characters are typed.
 */
export async function suggestCities(
  db: PrismaClient,
  text: string,
  opts: { limit?: number } = {},
): Promise<CitySuggestion[]> {
  const q = text.trim().toLowerCase();
  const limit = opts.limit ?? 8;
  if (q.length < 3) return [];
  const isPin = /^\d+$/.test(q);
  const where = isPin
    ? { pinCode: { startsWith: q } }
    : { city: { contains: q, mode: "insensitive" as const } };
  const select = { city: true, state: true, pinCode: true } as const;
  const [branches, chambers] = await Promise.all([
    db.clinicBranch.findMany({
      where: { ...where, isActive: true },
      select,
      take: 200,
    }),
    db.doctorPracticeLocation.findMany({ where, select, take: 200 }),
  ]);
  const rows = [...branches, ...chambers];
  const out = new Map<string, CitySuggestion>();
  if (isPin) {
    for (const r of rows) {
      const pin = r.pinCode.trim();
      if (!out.has(pin))
        out.set(pin, {
          value: pin,
          label: pin,
          detail: `${tidy(r.city)}, ${tidy(r.state)}`,
        });
    }
    return [...out.values()]
      .sort((a, b) => a.label.localeCompare(b.label))
      .slice(0, limit);
  }
  for (const r of rows) {
    const city = tidy(r.city);
    const key = city.toLowerCase();
    if (city && !out.has(key))
      out.set(key, { value: city, label: city, detail: tidy(r.state) || null });
  }
  for (const c of CITY_CENTRES) {
    const key = c.city.toLowerCase();
    if (key.includes(q) && !out.has(key))
      out.set(key, { value: c.city, label: c.city, detail: null });
  }
  return [...out.values()]
    .sort(
      (a, b) =>
        rank(a.label, q) - rank(b.label, q) || a.label.localeCompare(b.label),
    )
    .slice(0, limit);
}

function tidy(s: string): string {
  return s.trim().replace(/\s+/g, " ");
}
