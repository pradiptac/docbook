import type { PrismaClient } from "@docbook/database";
import { assertTourismOn } from "./config";

export type TourismRecipient = {
  kind: "doctor" | "clinic";
  id: string;
  name: string;
  speciality: string | null;
  city: string | null;
  /** Clinics: how many verified doctors could open the records. */
  doctors: number | null;
};

/** Best first: the name starts with it, a word does, anywhere. */
export function rank(name: string, q: string) {
  const n = name.toLowerCase();
  if (n.startsWith(q)) return 0;
  return n.split(/[\s/&,.()-]+/).some((w) => w.startsWith(q)) ? 1 : 2;
}

/**
 * Verified doctors or clinics to share records with, by part of the name. The
 * same people as in the public search. Clinics without a verified doctor are
 * left out, as nobody there could open anything.
 */
export async function searchTourismRecipients(
  db: PrismaClient,
  userId: string,
  kind: "doctor" | "clinic",
  text: string,
): Promise<TourismRecipient[]> {
  await assertTourismOn(db);
  const q = text
    .trim()
    .toLowerCase()
    .replace(/^dr\.?\s+/, "")
    .slice(0, 60);
  if (q.length < 2) return [];
  const has = { contains: q, mode: "insensitive" as const };
  const list: TourismRecipient[] =
    kind === "doctor"
      ? (
          await db.doctorProfile.findMany({
            where: {
              verificationStatus: "APPROVED",
              isDemo: false,
              userId: { not: userId },
              OR: [{ displayName: has }, { user: { name: has } }],
            },
            select: {
              id: true,
              displayName: true,
              user: { select: { name: true } },
              specialities: {
                select: { speciality: { select: { name: true } } },
                take: 1,
              },
              locations: { select: { city: true }, take: 1 },
            },
            orderBy: { id: "asc" },
            take: 40,
          })
        ).map((d) => ({
          kind,
          id: d.id,
          name: d.displayName?.trim() || d.user.name,
          speciality: d.specialities[0]?.speciality.name ?? null,
          city: d.locations[0]?.city ?? null,
          doctors: null,
        }))
      : (
          await db.clinic.findMany({
            where: {
              verificationStatus: "APPROVED",
              isDemo: false,
              isSandbox: false,
              name: has,
              associations: {
                some: {
                  status: "ACTIVE",
                  doctor: { verificationStatus: "APPROVED" },
                },
              },
            },
            select: {
              id: true,
              name: true,
              branches: {
                where: { isActive: true },
                select: { city: true },
                take: 1,
              },
              associations: {
                where: {
                  status: "ACTIVE",
                  doctor: { verificationStatus: "APPROVED" },
                },
                select: { doctorProfileId: true },
                distinct: ["doctorProfileId"],
              },
            },
            orderBy: { id: "asc" },
            take: 40,
          })
        ).map((c) => ({
          kind,
          id: c.id,
          name: c.name,
          speciality: null,
          city: c.branches[0]?.city ?? null,
          doctors: c.associations.length,
        }));
  return list
    .sort(
      (a, b) => rank(a.name, q) - rank(b.name, q) || a.name.localeCompare(b.name),
    )
    .slice(0, 8);
}
