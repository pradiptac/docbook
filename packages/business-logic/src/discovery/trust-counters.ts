import type { PrismaClient } from "@docbook/database";
import { HOUR_MS, ttlCache } from "./memo";

/** Live platform figures for the home page "trust counters" section. */
export type TrustCounters = {
  verifiedDoctors: number;
  completedVisits: number;
  /** Cities with at least one listed (approved, non-demo) doctor. */
  cities: number;
  /** Review-weighted average of listed doctors' ratings, 1–5; null with no reviews. */
  averageRating: number | null;
  /** Reviews behind the average. */
  reviewCount: number;
};

export type TrustCounterKey = "verifiedDoctors" | "completedVisits" | "cities" | "averageRating";

/**
 * Smallest figure worth showing. For the rating, the minimum is the number of
 * reviews behind it, so a 5.0 from two reviews is never shown.
 */
export type TrustMinimums = Record<TrustCounterKey, number>;

export const DEFAULT_TRUST_MINIMUMS: TrustMinimums = {
  verifiedDoctors: 10,
  completedVisits: 100,
  cities: 3,
  averageRating: 25,
};

export type VisibleTrustCounter = { key: TrustCounterKey; value: number };

/** Figures at or above their minimum, in display order. Nothing below a minimum is returned. */
export function visibleTrustCounters(
  counters: TrustCounters,
  minimums: Partial<TrustMinimums> = {},
): VisibleTrustCounter[] {
  const min = { ...DEFAULT_TRUST_MINIMUMS, ...minimums };
  const out: VisibleTrustCounter[] = [];
  if (counters.verifiedDoctors > 0 && counters.verifiedDoctors >= min.verifiedDoctors) {
    out.push({ key: "verifiedDoctors", value: counters.verifiedDoctors });
  }
  if (counters.completedVisits > 0 && counters.completedVisits >= min.completedVisits) {
    out.push({ key: "completedVisits", value: counters.completedVisits });
  }
  if (counters.cities > 0 && counters.cities >= min.cities) {
    out.push({ key: "cities", value: counters.cities });
  }
  if (
    counters.averageRating != null &&
    counters.reviewCount > 0 &&
    counters.reviewCount >= min.averageRating
  ) {
    out.push({ key: "averageRating", value: Math.round(counters.averageRating * 10) / 10 });
  }
  return out;
}

const listed = { verificationStatus: "APPROVED", isDemo: false } as const;
const trustCache = ttlCache<TrustCounters>(HOUR_MS);

async function loadTrustCounters(db: PrismaClient): Promise<TrustCounters> {
  const [verifiedDoctors, completedVisits, cityRows, rated] = await Promise.all([
    db.doctorProfile.count({ where: listed }),
    db.appointment.count({ where: { status: "COMPLETED", doctor: listed } }),
    db.doctorPracticeLocation.findMany({
      where: { doctor: listed },
      select: { city: true },
      distinct: ["city"],
    }),
    db.doctorProfile.findMany({
      where: { ...listed, reviewCount: { gt: 0 }, averageRating: { not: null } },
      select: { averageRating: true, reviewCount: true },
    }),
  ]);
  const cities = new Set(cityRows.map((r) => r.city.trim().toLowerCase()).filter(Boolean)).size;
  let weighted = 0;
  let reviewCount = 0;
  for (const r of rated) {
    weighted += (r.averageRating ?? 0) * r.reviewCount;
    reviewCount += r.reviewCount;
  }
  return {
    verifiedDoctors,
    completedVisits,
    cities,
    averageRating: reviewCount > 0 ? weighted / reviewCount : null,
    reviewCount,
  };
}

/** Live counters from real data, cached for about an hour per server process. */
export async function getTrustCounters(db: PrismaClient): Promise<TrustCounters> {
  return trustCache.get("trust", () => loadTrustCounters(db));
}
