import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";

export type SavedDoctorDto = {
  doctorProfileId: string;
  slug: string;
  name: string;
  speciality: string | null;
  city: string | null;
  photoUrl: string | null;
  averageRating: number | null;
  lastVisitAt: string | null;
  savedAt: string | null;
};

/** Save or unsave a doctor. Returns the new state. */
export async function setDoctorSaved(
  db: PrismaClient,
  userId: string,
  doctorSlug: string,
  saved: boolean,
): Promise<{ saved: boolean }> {
  const doctor = await db.doctorProfile.findUnique({
    where: { slug: doctorSlug },
    select: { id: true },
  });
  if (!doctor) {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor not found.", 404);
  }
  if (saved) {
    await db.savedDoctor.upsert({
      where: { userId_doctorProfileId: { userId, doctorProfileId: doctor.id } },
      create: { userId, doctorProfileId: doctor.id },
      update: {},
    });
  } else {
    await db.savedDoctor.deleteMany({
      where: { userId, doctorProfileId: doctor.id },
    });
  }
  return { saved };
}

export async function isDoctorSaved(
  db: PrismaClient,
  userId: string,
  doctorSlug: string,
): Promise<boolean> {
  const row = await db.savedDoctor.findFirst({
    where: { userId, doctor: { slug: doctorSlug } },
    select: { id: true },
  });
  return Boolean(row);
}

/**
 * "Your doctors": saved doctors first, then doctors the patient has seen
 * (completed or confirmed visits), most recent first.
 */
export async function listMyDoctors(
  db: PrismaClient,
  userId: string,
  limit = 8,
): Promise<SavedDoctorDto[]> {
  const doctorSelect = {
    id: true,
    slug: true,
    displayName: true,
    photoObjectKey: true,
    averageRating: true,
    specialities: {
      take: 1,
      select: { speciality: { select: { name: true } } },
    },
    locations: { take: 1, select: { city: true } },
    user: { select: { name: true } },
  } as const;

  const [saved, visits] = await Promise.all([
    db.savedDoctor.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: { createdAt: true, doctor: { select: doctorSelect } },
    }),
    db.appointment.findMany({
      where: { patientUserId: userId, status: { in: ["COMPLETED", "CONFIRMED"] } },
      orderBy: { startsAt: "desc" },
      take: 40,
      select: { startsAt: true, doctor: { select: doctorSelect } },
    }),
  ]);

  const lastVisit = new Map<string, Date>();
  for (const v of visits) {
    if (!lastVisit.has(v.doctor.id)) lastVisit.set(v.doctor.id, v.startsAt);
  }

  type Doc = (typeof saved)[number]["doctor"];
  const toDto = (d: Doc, savedAt: Date | null): SavedDoctorDto => ({
    doctorProfileId: d.id,
    slug: d.slug,
    name: d.displayName?.trim() || d.user.name,
    speciality: d.specialities[0]?.speciality.name ?? null,
    city: d.locations[0]?.city ?? null,
    photoUrl: d.photoObjectKey
      ? `/api/v1/doctors/${encodeURIComponent(d.slug)}/photo`
      : null,
    averageRating: d.averageRating,
    lastVisitAt: lastVisit.get(d.id)?.toISOString() ?? null,
    savedAt: savedAt?.toISOString() ?? null,
  });

  const out: SavedDoctorDto[] = [];
  const seen = new Set<string>();
  for (const s of saved) {
    seen.add(s.doctor.id);
    out.push(toDto(s.doctor, s.createdAt));
  }
  for (const v of visits) {
    if (out.length >= limit) break;
    if (seen.has(v.doctor.id)) continue;
    seen.add(v.doctor.id);
    out.push(toDto(v.doctor, null));
  }
  return out.slice(0, limit);
}
