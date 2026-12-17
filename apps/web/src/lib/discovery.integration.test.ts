import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import {
  ensureDoctorProfile,
  ensureSelfFamilyMember,
  listFamilyMembers,
  saveAvailability,
  saveConsultationConfig,
  savePracticeLocation,
  saveProfessionalDetails,
  searchDoctors,
  setDoctorVerificationStatus,
} from "@docbook/business-logic";
import { auth } from "@/lib/auth";

const suffix = Date.now();
const doctorEmail = `disc.doctor.${suffix}@example.com`;
const patientEmail = `disc.patient.${suffix}@example.com`;
const password = "Password123!";

describe("discovery & family integration", () => {
  let doctorSlug = "";
  let patientUserId = "";
  const specialitySlug = "dermatology";

  beforeAll(async () => {
    const doctor = await auth.api.signUpEmail({
      body: { name: "Dr Disc", email: doctorEmail, password },
    });
    const patient = await auth.api.signUpEmail({
      body: { name: "Disc Patient", email: patientEmail, password },
    });
    patientUserId = patient.user.id;

    const speciality = await prisma.speciality.upsert({
      where: { slug: specialitySlug },
      create: { name: "Dermatology", slug: specialitySlug },
      update: {},
    });

    await ensureDoctorProfile(prisma, {
      id: doctor.user.id,
      name: "Dr Disc",
    });
    const profile = await saveProfessionalDetails(prisma, doctor.user.id, {
      displayName: `Dr Disc ${suffix}`,
      gender: "OTHER",
      bio: "Discovery test",
      specialityIds: [speciality.id],
      qualifications: [{ degree: "MBBS", institution: "AIIMS", year: 2010 }],
      registrationCouncil: "NMC",
      registrationNumber: `DISC-${suffix}`,
      registrationYear: 2011,
      yearsExperience: 12,
      languages: ["English"],
    });
    await savePracticeLocation(prisma, doctor.user.id, {
      name: "Disc Chamber",
      addressLine1: "9 Test St",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560001",
      latitude: 12.9716,
      longitude: 77.5946,
      googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
      contactPhone: "+919876543210",
    });
    await saveConsultationConfig(prisma, doctor.user.id, {
      consultationFeePaise: 60000,
      followUpFeePaise: 30000,
      appointmentDurationMin: 30,
      bookingNoticeHours: 0,
      advanceBookingDays: 30,
    });
    await saveAvailability(prisma, doctor.user.id, {
      weeklyAvailability: [{ day: 2, start: "09:00", end: "11:00" }],
    });
    await setDoctorVerificationStatus(
      prisma,
      profile.id,
      "APPROVED",
      doctor.user.id,
    );
    doctorSlug = profile.slug;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [doctorEmail, patientEmail] } },
    });
    await prisma.$disconnect();
  });

  it("finds approved doctors by city and speciality", async () => {
    const { results } = await searchDoctors(prisma, {
      city: "Bengaluru",
      speciality: specialitySlug,
      limit: 20,
    });
    expect(results.some((r) => r.slug === doctorSlug)).toBe(true);
    const hit = results.find((r) => r.slug === doctorSlug)!;
    expect(hit.verificationStatus).toBe("APPROVED");
    expect(hit.primaryLocation?.city).toBe("Bengaluru");
  });

  it("ensures a SELF family member for patients", async () => {
    await ensureSelfFamilyMember(prisma, patientUserId, "Disc Patient");
    const members = await listFamilyMembers(prisma, patientUserId);
    expect(members.some((m) => m.relationship === "SELF")).toBe(true);
  });
});
