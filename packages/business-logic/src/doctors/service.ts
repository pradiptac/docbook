import type {
  DoctorDocumentType,
  DoctorOnboardingStep,
  Prisma,
  PrismaClient,
  VerificationStatus,
} from "@docbook/database";
import type {
  DoctorAvailabilityInput,
  DoctorConsultationInput,
  DoctorPracticeInput,
  DoctorProfessionalInput,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { processImageUpload } from "../storage/images";
import { getObjectStore } from "../storage/object-store";
import { ensureFreeSubscription, hasFeature } from "../subscriptions/service";
import { slugifyDoctorName, withSlugSuffix } from "./slug";
import { rememberOldSlug } from "../profiles/public-slug";
import { assertNoHoursClash } from "../schedules/clashes";
import { safeUpload } from "../storage/upload-safety";

const doctorInclude = {
  department: true,
  specialities: { include: { speciality: true } },
  qualifications: { include: { qualification: true } },
  locations: true,
  documents: true,
  landingTemplate: true,
  user: { select: { id: true, email: true, name: true, phone: true } },
} satisfies Prisma.DoctorProfileInclude;

export type DoctorWithRelations = Prisma.DoctorProfileGetPayload<{
  include: typeof doctorInclude;
}>;

function assertEditable(status: VerificationStatus) {
  if (status === "SUSPENDED") {
    throw new AuthorizationError(
      "DOCTOR_SUSPENDED",
      "This doctor profile is suspended and cannot be edited.",
      403,
    );
  }
}

async function uniqueSlug(db: PrismaClient, displayName: string, userId: string) {
  const base = slugifyDoctorName(displayName);
  const existing = await db.doctorProfile.findUnique({ where: { slug: base } });
  if ((!existing || existing.userId === userId) && base !== "settings") {
    return base;
  }
  return withSlugSuffix(base, userId.slice(-6).toLowerCase());
}

/** Ensures exactly one DoctorProfile + DOCTOR role for the user. */
export async function ensureDoctorProfile(
  db: PrismaClient,
  user: { id: string; name: string },
): Promise<DoctorWithRelations> {
  const existing = await db.doctorProfile.findUnique({
    where: { userId: user.id },
    include: doctorInclude,
  });
  if (existing) return existing;

  const slug = await uniqueSlug(db, user.name, user.id);

  try {
    return await db.$transaction(async (tx) => {
      await tx.userRole.upsert({
        where: { userId_role: { userId: user.id, role: "DOCTOR" } },
        create: { userId: user.id, role: "DOCTOR" },
        update: {},
      });

      const created = await tx.doctorProfile.create({
        data: {
          userId: user.id,
          slug,
          displayName: user.name,
          onboardingStep: "PROFESSIONAL",
          verificationStatus: "DRAFT",
        },
        include: doctorInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "doctor.profile_created",
          entityType: "doctor_profile",
          entityId: created.id,
        },
      });

      return created;
    });
  } catch (error) {
    // Concurrent create (e.g. React StrictMode double POST) — return winner.
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      const raced = await db.doctorProfile.findUnique({
        where: { userId: user.id },
        include: doctorInclude,
      });
      if (raced) return raced;
    }
    throw error;
  }
}

export async function getDoctorByUserId(
  db: PrismaClient,
  userId: string,
): Promise<DoctorWithRelations | null> {
  return db.doctorProfile.findUnique({
    where: { userId },
    include: doctorInclude,
  });
}

export async function getPublicDoctorBySlug(
  db: PrismaClient,
  slug: string,
): Promise<DoctorWithRelations | null> {
  const doctor = await db.doctorProfile.findFirst({
    where: { slug, verificationStatus: "APPROVED" },
    include: doctorInclude,
  });
  return doctor && { ...doctor, offersTelemedicine: await canBookVideo(db, doctor) };
}

/** Video visits need the doctor's switch and a plan that includes them; booking checks the same two. */
export async function canBookVideo(db: PrismaClient, doctor: { id: string; offersTelemedicine: boolean }): Promise<boolean> {
  return doctor.offersTelemedicine && (await hasFeature(db, { kind: "doctor", doctorProfileId: doctor.id }, "telemedicine"));
}

export async function listSpecialities(db: PrismaClient) {
  return db.speciality.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function listQualifications(db: PrismaClient) {
  return db.qualification.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function listDepartments(db: PrismaClient) {
  return db.department.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function listRegistrationCouncils(db: PrismaClient) {
  return db.registrationCouncil.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function listSpokenLanguages(db: PrismaClient) {
  return db.spokenLanguage.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function listIndianStates(db: PrismaClient) {
  return db.indianState.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function saveProfessionalDetails(
  db: PrismaClient,
  userId: string,
  input: DoctorProfessionalInput,
): Promise<DoctorWithRelations> {
  const doctor = await ensureDoctorProfile(db, {
    id: userId,
    name: input.displayName,
  });
  assertEditable(doctor.verificationStatus);

  const specialities = await db.speciality.findMany({
    where: { id: { in: input.specialityIds }, isActive: true },
  });
  if (specialities.length !== input.specialityIds.length) {
    throw new AuthorizationError(
      "INVALID_SPECIALITY",
      "One or more specialities are invalid.",
      400,
    );
  }

  let departmentId: string | null = input.departmentId ?? null;
  if (departmentId) {
    const department = await db.department.findFirst({
      where: { id: departmentId, isActive: true },
    });
    if (!department) {
      throw new AuthorizationError(
        "INVALID_DEPARTMENT",
        "Department is invalid.",
        400,
      );
    }
  }

  const qualificationIds = input.qualifications
    .map((q) => q.qualificationId)
    .filter((id): id is string => Boolean(id));
  if (qualificationIds.length > 0) {
    const found = await db.qualification.findMany({
      where: { id: { in: qualificationIds }, isActive: true },
    });
    if (found.length !== new Set(qualificationIds).size) {
      throw new AuthorizationError(
        "INVALID_QUALIFICATION",
        "One or more qualifications are invalid.",
        400,
      );
    }
  }

  // A chosen address stays; otherwise it follows the name and the old one redirects.
  const slug = doctor.slugChangedAt ? doctor.slug : await uniqueSlug(db, input.displayName, userId);

  return db.$transaction(async (tx) => {
    if (slug !== doctor.slug) await rememberOldSlug(tx, "doctor", doctor.slug, doctor.id);
    await tx.doctorSpeciality.deleteMany({
      where: { doctorProfileId: doctor.id },
    });
    await tx.doctorQualification.deleteMany({
      where: { doctorProfileId: doctor.id },
    });

    const updated = await tx.doctorProfile.update({
      where: { id: doctor.id },
      data: {
        slug,
        displayName: input.displayName,
        gender: input.gender ?? "UNSPECIFIED",
        bio: input.bio ?? null,
        departmentId,
        registrationCouncil: input.registrationCouncil,
        registrationNumber: input.registrationNumber,
        registrationYear: input.registrationYear,
        yearsExperience: input.yearsExperience,
        languages: input.languages,
        onboardingStep: "PRACTICE",
        verificationStatus:
          doctor.verificationStatus === "REJECTED"
            ? "DRAFT"
            : doctor.verificationStatus === "APPROVED"
              ? "APPROVED"
              : "DRAFT",
        specialities: {
          create: input.specialityIds.map((specialityId) => ({ specialityId })),
        },
        qualifications: {
          create: input.qualifications.map((q) => ({
            qualificationId: q.qualificationId ?? null,
            degree: q.degree,
            institution: q.institution,
            year: q.year,
          })),
        },
      },
      include: doctorInclude,
    });

    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "doctor.professional_saved",
        entityType: "doctor_profile",
        entityId: doctor.id,
      },
    });

    return updated;
  });
}

export async function savePracticeLocation(
  db: PrismaClient,
  userId: string,
  input: DoctorPracticeInput,
): Promise<DoctorWithRelations> {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "Start doctor onboarding first.", 404);
  }
  assertEditable(doctor.verificationStatus);

  return db.$transaction(async (tx) => {
    const locationData = {
      name: input.name,
      addressLine1: input.addressLine1,
      addressLine2: input.addressLine2,
      city: input.city,
      state: input.state,
      pinCode: input.pinCode,
      latitude: input.latitude,
      longitude: input.longitude,
      googleMapsUrl: input.googleMapsUrl,
      contactPhone: input.contactPhone,
      isPrimary: true,
    };
    const existing = await tx.doctorPracticeLocation.findFirst({
      where: { doctorProfileId: doctor.id },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    });
    if (existing) {
      // Preserve location id so appointments/schedules keep their FK.
      await tx.doctorPracticeLocation.update({
        where: { id: existing.id },
        data: locationData,
      });
      await tx.doctorPracticeLocation.deleteMany({
        where: {
          doctorProfileId: doctor.id,
          id: { not: existing.id },
          appointments: { none: {} },
        },
      });
    } else {
      await tx.doctorPracticeLocation.create({
        data: { doctorProfileId: doctor.id, ...locationData },
      });
    }

    return tx.doctorProfile.update({
      where: { id: doctor.id },
      data: { onboardingStep: "CONSULTATION" },
      include: doctorInclude,
    });
  });
}

export async function saveConsultationConfig(
  db: PrismaClient,
  userId: string,
  input: DoctorConsultationInput,
): Promise<DoctorWithRelations> {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "Start doctor onboarding first.", 404);
  }
  assertEditable(doctor.verificationStatus);

  return db.doctorProfile.update({
    where: { id: doctor.id },
    data: {
      consultationFeePaise: input.consultationFeePaise,
      followUpFeePaise: input.followUpFeePaise,
      appointmentDurationMin: input.appointmentDurationMin,
      bookingNoticeHours: input.bookingNoticeHours,
      advanceBookingDays: input.advanceBookingDays,
      ...(input.offersTelemedicine !== undefined
        ? { offersTelemedicine: input.offersTelemedicine }
        : {}),
      onboardingStep: "AVAILABILITY",
    },
    include: doctorInclude,
  });
}

/**
 * Problems in a weekly hours list: bad times, end before start, or two
 * ranges on the same day that overlap. Empty when the list is fine.
 */
export function weeklyHoursProblems(slots: Array<{ day: number; start: string; end: string }>): string[] {
  const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const out: string[] = [];
  const ok = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  for (const s of slots) {
    if (!ok(s.start) || !ok(s.end)) out.push(`${DAY[s.day] ?? "A day"}: use times like 09:30.`);
    else if (s.start >= s.end) out.push(`${DAY[s.day]}: ${s.start}–${s.end} must end after it starts.`);
  }
  for (let d = 0; d < 7; d++) {
    const day = slots.filter((s) => s.day === d).sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 1; i < day.length; i++) {
      if (day[i]!.start < day[i - 1]!.end) {
        out.push(`${DAY[d]}: ${day[i - 1]!.start}–${day[i - 1]!.end} and ${day[i]!.start}–${day[i]!.end} overlap.`);
      }
    }
  }
  return out;
}

/**
 * Doctor settings: replace the weekly hours at the doctor's own chamber.
 * Unlike onboarding, this keeps the onboarding step and verification as they are.
 */
export async function saveWeeklyHours(
  db: PrismaClient,
  userId: string,
  slots: Array<{ day: number; start: string; end: string }>,
): Promise<Array<{ day: number; start: string; end: string }>> {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Start doctor onboarding first.", 404);
  assertEditable(doctor.verificationStatus);
  const problems = weeklyHoursProblems(slots);
  if (problems.length) throw new AuthorizationError("INVALID_AVAILABILITY", problems[0]!, 400);
  await assertNoHoursClash(db, doctor.id, slots, { ownChamber: true });
  const sorted = [...slots].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
  await db.doctorProfile.update({ where: { id: doctor.id }, data: { weeklyAvailability: sorted } });
  return sorted;
}

export async function saveAvailability(
  db: PrismaClient,
  userId: string,
  input: DoctorAvailabilityInput,
): Promise<DoctorWithRelations> {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "Start doctor onboarding first.", 404);
  }
  assertEditable(doctor.verificationStatus);

  for (const slot of input.weeklyAvailability) {
    if (slot.start >= slot.end) {
      throw new AuthorizationError(
        "INVALID_AVAILABILITY",
        "Each availability slot must end after it starts.",
        400,
      );
    }
  }

  await assertNoHoursClash(db, doctor.id, input.weeklyAvailability, { ownChamber: true });

  return db.doctorProfile.update({
    where: { id: doctor.id },
    data: {
      weeklyAvailability: input.weeklyAvailability,
      onboardingStep: "DOCUMENTS",
    },
    include: doctorInclude,
  });
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function uploadDoctorDocument(
  db: PrismaClient,
  userId: string,
  input: {
    type: DoctorDocumentType;
    fileName: string;
    contentType: string;
    body: Buffer;
  },
): Promise<DoctorWithRelations> {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "Start doctor onboarding first.", 404);
  }
  assertEditable(doctor.verificationStatus);

  const isPhoto = input.type === "PROFILE_PHOTO";
  const isImageAsset =
    isPhoto || input.contentType.startsWith("image/");

  let uploadBody = input.body;
  let uploadContentType = input.contentType;
  let uploadFileName = input.fileName;

  if (isImageAsset && input.contentType !== "application/pdf") {
    const processed = await processImageUpload(input.body, {
      maxEdge: isPhoto ? 1024 : 2048,
    });
    uploadBody = processed.body;
    uploadContentType = processed.contentType;
    const ext =
      processed.contentType === "image/png"
        ? "png"
        : processed.contentType === "image/webp"
          ? "webp"
          : "jpg";
    uploadFileName = input.fileName.replace(/\.[^.]+$/, "") + `.${ext}`;
  } else {
    if (input.body.byteLength === 0 || input.body.byteLength > MAX_UPLOAD_BYTES) {
      throw new AuthorizationError(
        "INVALID_FILE_SIZE",
        "File must be between 1 byte and 5MB.",
        400,
      );
    }
    // The bytes decide the type; what the browser says about the file is not trusted.
    const safe = await safeUpload(input);
    uploadBody = safe.body;
    uploadContentType = safe.contentType;
  }

  const store = getObjectStore();
  const previousPhotoKey = isPhoto ? doctor.photoObjectKey : null;
  const stored = await store.put({
    folder: `doctors/${doctor.id}`,
    fileName: uploadFileName,
    contentType: uploadContentType,
    body: uploadBody,
  });

  const updated = await db.$transaction(async (tx) => {
    if (isPhoto) {
      await tx.doctorDocument.deleteMany({
        where: { doctorProfileId: doctor.id, type: "PROFILE_PHOTO" },
      });
    }

    await tx.doctorDocument.create({
      data: {
        doctorProfileId: doctor.id,
        type: input.type,
        fileName: uploadFileName,
        contentType: stored.contentType,
        sizeBytes: stored.sizeBytes,
        objectKey: stored.objectKey,
        isPrivate: !isPhoto,
      },
    });

    return tx.doctorProfile.update({
      where: { id: doctor.id },
      data: {
        photoObjectKey: isPhoto ? stored.objectKey : doctor.photoObjectKey,
        onboardingStep:
          doctor.onboardingStep === "DOCUMENTS" ||
          doctor.onboardingStep === "REVIEW" ||
          doctor.onboardingStep === "SUBMITTED"
            ? "REVIEW"
            : doctor.onboardingStep,
      },
      include: doctorInclude,
    });
  });

  if (previousPhotoKey && previousPhotoKey !== stored.objectKey) {
    await store.delete(previousPhotoKey);
  }

  return updated;
}

export function canSubmitDoctor(doctor: DoctorWithRelations): {
  ok: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  if (!doctor.displayName) missing.push("displayName");
  if (!doctor.registrationNumber) missing.push("registrationNumber");
  if (doctor.specialities.length === 0) missing.push("specialities");
  if (doctor.qualifications.length === 0) missing.push("qualifications");
  if (doctor.locations.length === 0) missing.push("practiceLocation");
  else {
    const primary = doctor.locations[0];
    if (
      primary == null ||
      primary.latitude == null ||
      primary.longitude == null ||
      !primary.googleMapsUrl
    ) {
      missing.push("chamberGoogleMapsLocation");
    }
  }
  if (doctor.consultationFeePaise == null) missing.push("consultationFee");
  if (!doctor.weeklyAvailability) missing.push("weeklyAvailability");
  const hasRegDoc = doctor.documents.some(
    (d) => d.type === "MEDICAL_REGISTRATION",
  );
  if (!hasRegDoc) missing.push("medicalRegistrationDocument");
  return { ok: missing.length === 0, missing };
}

export async function submitDoctorForReview(
  db: PrismaClient,
  userId: string,
): Promise<DoctorWithRelations> {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError("DOCTOR_NOT_FOUND", "Start doctor onboarding first.", 404);
  }
  assertEditable(doctor.verificationStatus);

  const check = canSubmitDoctor(doctor);
  if (!check.ok) {
    throw new AuthorizationError(
      "ONBOARDING_INCOMPLETE",
      `Complete required fields before submitting: ${check.missing.join(", ")}`,
      400,
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.doctorProfile.update({
      where: { id: doctor.id },
      data: {
        verificationStatus: "PENDING",
        onboardingStep: "SUBMITTED",
        submittedAt: new Date(),
        rejectionReason: null,
      },
      include: doctorInclude,
    });

    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "doctor.submitted_for_review",
        entityType: "doctor_profile",
        entityId: doctor.id,
      },
    });

    return updated;
  });
}

/** Admin/dev helper for tests — approve a doctor without building admin UI yet. */
export async function setDoctorVerificationStatus(
  db: PrismaClient,
  doctorId: string,
  status: VerificationStatus,
  actorId?: string,
  rejectionReason?: string,
): Promise<DoctorWithRelations> {
  const updated = await db.$transaction(async (tx) => {
    const row = await tx.doctorProfile.update({
      where: { id: doctorId },
      data: {
        verificationStatus: status,
        reviewedAt: new Date(),
        rejectionReason: status === "REJECTED" ? rejectionReason ?? "Rejected" : null,
      },
      include: doctorInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: `doctor.verification_${status.toLowerCase()}`,
        entityType: "doctor_profile",
        entityId: doctorId,
        metadata: rejectionReason ? { rejectionReason } : undefined,
      },
    });
    return row;
  });

  if (status === "APPROVED") {
    await ensureFreeSubscription(
      db,
      { kind: "doctor", doctorProfileId: doctorId },
      actorId,
    );
  }

  return updated;
}

export function toDoctorDto(doctor: DoctorWithRelations, opts?: { public?: boolean }) {
  const isPublic = opts?.public === true;
  return {
    id: doctor.id,
    slug: doctor.slug,
    displayName: doctor.displayName,
    gender: doctor.gender,
    bio: doctor.bio,
    registrationCouncil: isPublic ? doctor.registrationCouncil : doctor.registrationCouncil,
    registrationNumber: isPublic ? undefined : doctor.registrationNumber,
    registrationYear: doctor.registrationYear,
    yearsExperience: doctor.yearsExperience,
    languages: doctor.languages,
    consultationFeePaise: doctor.consultationFeePaise,
    followUpFeePaise: doctor.followUpFeePaise,
    offersTelemedicine: doctor.offersTelemedicine,
    offersHomeVisits: doctor.offersHomeVisits,
    homeVisitFeePaise: doctor.homeVisitFeePaise,
    homeVisitAreaCount: doctor.offersHomeVisits ? doctor.homeVisitPincodes.length : 0,
    appointmentDurationMin: doctor.appointmentDurationMin,
    bookingNoticeHours: isPublic ? undefined : doctor.bookingNoticeHours,
    advanceBookingDays: isPublic ? undefined : doctor.advanceBookingDays,
    weeklyAvailability: isPublic ? undefined : doctor.weeklyAvailability,
    onboardingStep: isPublic ? undefined : doctor.onboardingStep,
    verificationStatus: doctor.verificationStatus,
    rejectionReason: isPublic ? undefined : doctor.rejectionReason,
    submittedAt: doctor.submittedAt,
    department: doctor.department
      ? {
          id: doctor.department.id,
          name: doctor.department.name,
          slug: doctor.department.slug,
        }
      : null,
    specialities: doctor.specialities.map((s) => ({
      id: s.speciality.id,
      name: s.speciality.name,
      slug: s.speciality.slug,
    })),
    qualifications: doctor.qualifications.map((q) => ({
      id: q.id,
      qualificationId: q.qualificationId,
      degree: q.degree,
      institution: q.institution,
      year: q.year,
    })),
    locations: doctor.locations.map((l) => ({
      id: l.id,
      name: l.name,
      addressLine1: l.addressLine1,
      addressLine2: l.addressLine2,
      city: l.city,
      state: l.state,
      pinCode: l.pinCode,
      latitude: l.latitude,
      longitude: l.longitude,
      googleMapsUrl: l.googleMapsUrl,
      contactPhone: isPublic ? l.contactPhone : l.contactPhone,
    })),
    documents: isPublic
      ? []
      : doctor.documents.map((d) => ({
          id: d.id,
          type: d.type,
          fileName: d.fileName,
          contentType: d.contentType,
          sizeBytes: d.sizeBytes,
          isPrivate: d.isPrivate,
          createdAt: d.createdAt,
        })),
    hasPhoto: Boolean(doctor.photoObjectKey),
    brandPrimaryColor: doctor.brandPrimaryColor,
    brandAccentColor: doctor.brandAccentColor,
    user: isPublic
      ? undefined
      : {
          id: doctor.user.id,
          email: doctor.user.email,
          name: doctor.user.name,
          phone: doctor.user.phone,
        },
  };
}

export type { DoctorOnboardingStep };
