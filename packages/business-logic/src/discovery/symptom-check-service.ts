import type { PrismaClient } from "@docbook/database";
import { symptomCheckSchema } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { listActiveHealthConcerns } from "./health-concerns";
import { searchDoctors, type DoctorSearchResult } from "./service";
import { checkSearchHref, matchConcernText, recommendSpeciality, type CheckResult } from "./symptom-check";

export type SymptomCheckResponse = {
  result: CheckResult;
  concern: { slug: string; name: string } | null;
  searchHref: string | null;
  /** Instant consult topic (concern slug when it matches, else the speciality). */
  consultTopic: string | null;
  doctors: Array<
    Pick<DoctorSearchResult, "id" | "slug" | "displayName" | "consultationFeePaise" | "nextAvailableAt" | "averageRating" | "reviewCount"> & {
      city: string | null;
      speciality: string | null;
    }
  >;
};

function bySoonest(a: DoctorSearchResult, b: DoctorSearchResult): number {
  if (a.nextAvailableAt && b.nextAvailableAt) return a.nextAvailableAt.localeCompare(b.nextAvailableAt);
  if (a.nextAvailableAt) return -1;
  if (b.nextAvailableAt) return 1;
  return 0;
}

/** Up to `limit` doctors of a speciality with the soonest open slot (city first, then anywhere). */
async function soonestDoctors(db: PrismaClient, speciality: string, city: string | undefined, limit = 4) {
  const run = (c: string | undefined, available: "week" | undefined) =>
    searchDoctors(db, { speciality, city: c, available, limit: 12 })
      .then((r) => r.results)
      .catch(() => [] as DoctorSearchResult[]);
  // Open slots this week first (near the visitor, then anywhere), else any listed doctor.
  let rows = await run(city, "week");
  if (!rows.length && city) rows = await run(undefined, "week");
  if (!rows.length) rows = await run(city, undefined);
  return [...rows].sort(bySoonest).slice(0, limit);
}

/**
 * Runs the "Check what you need" answers: urgent care when any warning sign
 * is ticked (no doctors), otherwise a speciality, a reason and a few doctors.
 */
export async function runSymptomCheck(db: PrismaClient, raw: unknown): Promise<SymptomCheckResponse> {
  const parsed = symptomCheckSchema.safeParse(raw);
  if (!parsed.success) throw new AuthorizationError("VALIDATION_ERROR", "Please answer each question.", 400);
  const input = parsed.data;

  const [concerns, specialities] = await Promise.all([
    listActiveHealthConcerns(db).catch(() => []),
    db.speciality.findMany({ where: { isActive: true }, select: { slug: true, name: true } }),
  ]);
  const concern =
    (input.concernSlug ? concerns.find((c) => c.slug === input.concernSlug) : null) ??
    (input.text ? matchConcernText(input.text, concerns) : null);

  const result = recommendSpeciality({
    concern,
    who: input.who,
    since: input.since,
    redFlags: input.redFlags,
    specialities,
  });

  if (result.kind === "urgent") {
    return { result, concern: concern ? { slug: concern.slug, name: concern.name } : null, searchHref: null, consultTopic: null, doctors: [] };
  }

  const sameSpeciality = concern && concern.speciality.slug === result.speciality.slug;
  const doctors = await soonestDoctors(db, result.speciality.slug, input.city);
  return {
    result,
    concern: concern ? { slug: concern.slug, name: concern.name } : null,
    searchHref: checkSearchHref(result.speciality.slug, input.city, sameSpeciality ? concern.slug : null),
    consultTopic: sameSpeciality ? concern.slug : result.speciality.slug,
    doctors: doctors.map((d) => ({
      id: d.id,
      slug: d.slug,
      displayName: d.displayName,
      consultationFeePaise: d.consultationFeePaise,
      nextAvailableAt: d.nextAvailableAt,
      averageRating: d.averageRating,
      reviewCount: d.reviewCount,
      city: d.primaryLocation?.city ?? null,
      speciality: d.specialities[0]?.name ?? null,
    })),
  };
}
