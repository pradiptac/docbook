import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import {
  ensureDoctorProfile,
  getPublicDoctorBySlug,
  saveAvailability,
  saveConsultationConfig,
  savePracticeLocation,
  saveProfessionalDetails,
  setDoctorVerificationStatus,
  submitDoctorForReview,
  uploadDoctorDocument,
} from "@docbook/business-logic";
import { auth } from "@/lib/auth";

const suffix = Date.now();
const email = `doctor.${suffix}@example.com`;
const password = "Password123!";

describe("doctor onboarding integration", () => {
  let userId = "";
  let specialityId = "";

  beforeAll(async () => {
    const signed = await auth.api.signUpEmail({
      body: { name: "Dr Test User", email, password },
    });
    userId = signed.user.id;

    const speciality = await prisma.speciality.upsert({
      where: { slug: "family-medicine" },
      create: { name: "Family Medicine", slug: "family-medicine" },
      update: {},
    });
    specialityId = speciality.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  it("creates a single doctor profile idempotently", async () => {
    const first = await ensureDoctorProfile(prisma, {
      id: userId,
      name: "Dr Test User",
    });
    const second = await ensureDoctorProfile(prisma, {
      id: userId,
      name: "Dr Test User",
    });
    expect(first.id).toBe(second.id);

    const roles = await prisma.userRole.findMany({ where: { userId } });
    expect(roles.map((r) => r.role).sort()).toEqual(["DOCTOR", "PATIENT"]);
  });

  it("saves draft steps and submits for review", async () => {
    await saveProfessionalDetails(prisma, userId, {
      displayName: "Dr Test User",
      gender: "OTHER",
      bio: "Test bio",
      specialityIds: [specialityId],
      qualifications: [
        { degree: "MBBS", institution: "AIIMS", year: 2015 },
      ],
      registrationCouncil: "NMC",
      registrationNumber: `REG-${suffix}`,
      registrationYear: 2016,
      yearsExperience: 8,
      languages: ["English", "Hindi"],
    });

    await savePracticeLocation(prisma, userId, {
      name: "Test Chamber",
      addressLine1: "12 MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560001",
      latitude: 12.9716,
      longitude: 77.5946,
      googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
      contactPhone: "+919876543210",
    });

    await saveConsultationConfig(prisma, userId, {
      consultationFeePaise: 50000,
      followUpFeePaise: 30000,
      appointmentDurationMin: 20,
      bookingNoticeHours: 2,
      advanceBookingDays: 14,
    });

    await saveAvailability(prisma, userId, {
      weeklyAvailability: [
        { day: 1, start: "09:00", end: "12:00" },
        { day: 3, start: "14:00", end: "17:00" },
      ],
    });

    await uploadDoctorDocument(prisma, userId, {
      type: "MEDICAL_REGISTRATION",
      fileName: "reg.pdf",
      contentType: "application/pdf",
      body: Buffer.from(
        "%PDF-1.4\n1 0 obj <</Type /Catalog /Pages 2 0 R>> endobj\n2 0 obj <</Type /Pages /Kids [3 0 R] /Count 1>> endobj\n3 0 obj <</Type /Page /Parent 2 0 R /MediaBox [0 0 200 200]>> endobj\ntrailer <</Root 1 0 R /Size 4>>\n%%EOF\n",
      ),
    });

    const submitted = await submitDoctorForReview(prisma, userId);
    expect(submitted.verificationStatus).toBe("PENDING");

    const approved = await setDoctorVerificationStatus(
      prisma,
      submitted.id,
      "APPROVED",
      userId,
    );
    expect(approved.verificationStatus).toBe("APPROVED");

    const pub = await getPublicDoctorBySlug(prisma, approved.slug);
    expect(pub?.id).toBe(approved.id);
  });

  it("hides non-approved doctors from public slug lookup", async () => {
    const draftUser = await auth.api.signUpEmail({
      body: {
        name: "Draft Doc",
        email: `draft.${suffix}@example.com`,
        password,
      },
    });
    const draft = await ensureDoctorProfile(prisma, {
      id: draftUser.user.id,
      name: "Draft Doc",
    });
    const pub = await getPublicDoctorBySlug(prisma, draft.slug);
    expect(pub).toBeNull();
    await prisma.user.delete({ where: { id: draftUser.user.id } });
  });
});
