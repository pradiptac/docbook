import type { PrismaClient } from "@docbook/database";
import { assertTourismOn, getTourismIntake, isTourismCityOpen } from "./config";

/** Cities where DoctorX lists a verified doctor or clinic, for the city choice. */
export async function listTourismCities(db: PrismaClient): Promise<string[]> {
  await assertTourismOn(db);
  return findTourismCities(db);
}

/** The ones a new request can ask for: all, or those an admin opened. */
export async function listOpenTourismCities(
  db: PrismaClient,
): Promise<string[]> {
  const [cities, intake] = await Promise.all([
    listTourismCities(db),
    getTourismIntake(db),
  ]);
  return cities.filter((c) => isTourismCityOpen(intake, c));
}

/** The same list for Settings, also while the switch is off. */
export async function findTourismCities(db: PrismaClient): Promise<string[]> {
  const [doctors, clinics] = await Promise.all([
    db.doctorPracticeLocation.findMany({
      where: { doctor: { verificationStatus: "APPROVED", isDemo: false } },
      select: { city: true },
      distinct: ["city"],
    }),
    db.clinicBranch.findMany({
      where: {
        isActive: true,
        clinic: {
          verificationStatus: "APPROVED",
          isDemo: false,
          isSandbox: false,
        },
      },
      select: { city: true },
      distinct: ["city"],
    }),
  ]);
  const byKey = new Map<string, string>();
  for (const row of [...doctors, ...clinics]) {
    const city = row.city.trim();
    const key = city.toLowerCase();
    if (city && !byKey.has(key)) byKey.set(key, city);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "en"));
}
