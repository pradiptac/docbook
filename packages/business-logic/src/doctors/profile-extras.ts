import type { PrismaClient } from "@docbook/database";
import { doctorProfileExtrasSchema, type DoctorProfileExtrasInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";

/**
 * Profile details a doctor writes for their public page: education and work
 * timeline, memberships, awards and up to five FAQs. Saving replaces every
 * list, in the order given.
 */
export type DoctorProfileExtras = {
  educations: Array<{ degree: string; institution: string; startYear: number | null; endYear: number | null }>;
  experiences: Array<{
    role: string;
    organisation: string;
    city: string | null;
    startYear: number;
    endYear: number | null;
  }>;
  memberships: string[];
  awards: Array<{ title: string; awardedBy: string | null; year: number | null }>;
  faqs: Array<{ question: string; answer: string }>;
};

/** Validates a profile-details payload; throws a 400 with the first problem. */
export function parseDoctorProfileExtras(raw: unknown): DoctorProfileExtrasInput {
  const parsed = doctorProfileExtrasSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? `${issue.path.join(".")}: ` : "";
    throw new AuthorizationError("VALIDATION_ERROR", `${where}${issue?.message ?? "Check the form."}`, 400);
  }
  return parsed.data;
}

export async function getDoctorProfileExtras(
  db: PrismaClient,
  doctorProfileId: string,
): Promise<DoctorProfileExtras> {
  const order = { sortOrder: "asc" as const };
  const d = await db.doctorProfile.findUnique({
    where: { id: doctorProfileId },
    select: {
      memberships: true,
      educations: { orderBy: order },
      experiences: { orderBy: order },
      awards: { orderBy: order },
      profileFaqs: { orderBy: order },
    },
  });
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor not found.", 404);
  return {
    educations: d.educations.map(({ degree, institution, startYear, endYear }) => ({
      degree,
      institution,
      startYear,
      endYear,
    })),
    experiences: d.experiences.map(({ role, organisation, city, startYear, endYear }) => ({
      role,
      organisation,
      city,
      startYear,
      endYear,
    })),
    memberships: d.memberships,
    awards: d.awards.map(({ title, awardedBy, year }) => ({ title, awardedBy, year })),
    faqs: d.profileFaqs.map(({ question, answer }) => ({ question, answer })),
  };
}

export async function saveDoctorProfileExtras(
  db: PrismaClient,
  doctorProfileId: string,
  raw: unknown,
): Promise<DoctorProfileExtras> {
  const input = parseDoctorProfileExtras(raw);
  const id = doctorProfileId;
  await db.$transaction([
    db.doctorEducation.deleteMany({ where: { doctorProfileId: id } }),
    db.doctorExperience.deleteMany({ where: { doctorProfileId: id } }),
    db.doctorAward.deleteMany({ where: { doctorProfileId: id } }),
    db.doctorProfileFaq.deleteMany({ where: { doctorProfileId: id } }),
    db.doctorEducation.createMany({
      data: input.educations.map((e, i) => ({
        doctorProfileId: id,
        degree: e.degree,
        institution: e.institution,
        startYear: e.startYear ?? null,
        endYear: e.endYear ?? null,
        sortOrder: i,
      })),
    }),
    db.doctorExperience.createMany({
      data: input.experiences.map((e, i) => ({
        doctorProfileId: id,
        role: e.role,
        organisation: e.organisation,
        city: e.city ?? null,
        startYear: e.startYear,
        endYear: e.endYear ?? null,
        sortOrder: i,
      })),
    }),
    db.doctorAward.createMany({
      data: input.awards.map((a, i) => ({
        doctorProfileId: id,
        title: a.title,
        awardedBy: a.awardedBy ?? null,
        year: a.year ?? null,
        sortOrder: i,
      })),
    }),
    db.doctorProfileFaq.createMany({
      data: input.faqs.map((f, i) => ({ doctorProfileId: id, question: f.question, answer: f.answer, sortOrder: i })),
    }),
    db.doctorProfile.update({
      where: { id },
      data: { memberships: [...new Set(input.memberships)] },
    }),
  ]);
  return getDoctorProfileExtras(db, id);
}

async function ownDoctor(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: { id: true, verificationStatus: true },
  });
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Start doctor onboarding first.", 404);
  return d;
}

export async function getMyProfileExtras(db: PrismaClient, userId: string) {
  return getDoctorProfileExtras(db, (await ownDoctor(db, userId)).id);
}

export async function updateMyProfileExtras(db: PrismaClient, userId: string, raw: unknown) {
  const d = await ownDoctor(db, userId);
  if (d.verificationStatus === "SUSPENDED") {
    throw new AuthorizationError("DOCTOR_SUSPENDED", "This doctor profile is suspended and cannot be edited.", 403);
  }
  return saveDoctorProfileExtras(db, d.id, raw);
}

/** Admin edit on a doctor's behalf (audited). */
export async function adminUpdateDoctorProfileExtras(
  db: PrismaClient,
  doctorProfileId: string,
  raw: unknown,
  actorId: string,
) {
  const exists = await db.doctorProfile.findUnique({ where: { id: doctorProfileId }, select: { id: true } });
  if (!exists) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor not found.", 404);
  const saved = await saveDoctorProfileExtras(db, doctorProfileId, raw);
  await db.auditLog.create({
    data: {
      actorId,
      action: "admin.doctor_profile_details_updated",
      entityType: "doctor_profile",
      entityId: doctorProfileId,
      metadata: {
        educations: saved.educations.length,
        experiences: saved.experiences.length,
        awards: saved.awards.length,
        faqs: saved.faqs.length,
      },
    },
  });
  return saved;
}

export type SimilarDoctor = {
  slug: string;
  name: string;
  hasPhoto: boolean;
  speciality: string;
  city: string;
  yearsExperience: number | null;
  consultationFeePaise: number | null;
  averageRating: number | null;
  reviewCount: number;
};

/**
 * Listed doctors who share the primary speciality and city, best reviewed
 * first; never the doctor themself, demo or unapproved profiles.
 */
export async function listSimilarDoctors(
  db: PrismaClient,
  input: { doctorId: string; specialitySlug: string | null; city: string | null },
  limit = 4,
): Promise<SimilarDoctor[]> {
  if (!input.specialitySlug || !input.city) return [];
  const rows = await db.doctorProfile.findMany({
    where: {
      id: { not: input.doctorId },
      verificationStatus: "APPROVED",
      isDemo: false,
      specialities: { some: { speciality: { slug: input.specialitySlug } } },
      locations: { some: { city: { equals: input.city, mode: "insensitive" } } },
    },
    orderBy: [
      { reviewCount: "desc" },
      { averageRating: { sort: "desc", nulls: "last" } },
      { displayName: "asc" },
    ],
    take: Math.min(Math.max(limit, 1), 8),
    select: {
      slug: true,
      displayName: true,
      photoObjectKey: true,
      yearsExperience: true,
      consultationFeePaise: true,
      averageRating: true,
      reviewCount: true,
      specialities: {
        where: { speciality: { slug: input.specialitySlug } },
        select: { speciality: { select: { name: true } } },
        take: 1,
      },
    },
  });
  return rows.map((d) => ({
    slug: d.slug,
    name: d.displayName ?? d.slug,
    hasPhoto: Boolean(d.photoObjectKey),
    speciality: d.specialities[0]?.speciality.name ?? "",
    city: input.city as string,
    yearsExperience: d.yearsExperience,
    consultationFeePaise: d.consultationFeePaise,
    averageRating: d.reviewCount > 0 ? d.averageRating : null,
    reviewCount: d.reviewCount,
  }));
}
