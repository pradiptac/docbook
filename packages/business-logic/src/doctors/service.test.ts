import { describe, expect, it } from "vitest";
import { canSubmitDoctor } from "./service";
import { slugifyDoctorName } from "./slug";

describe("slugifyDoctorName", () => {
  it("normalizes names", () => {
    expect(slugifyDoctorName("Dr. Amira Hassan")).toBe("dr-amira-hassan");
  });
});

describe("canSubmitDoctor", () => {
  it("reports missing fields", () => {
    const result = canSubmitDoctor({
      id: "d1",
      userId: "u1",
      slug: "doc",
      slugChangedAt: null,
      morningBrief: true,
      morningBriefDate: null,
      displayName: null,
      gender: "UNSPECIFIED",
      bio: null,
      registrationCouncil: null,
      registrationNumber: null,
      registrationYear: null,
      yearsExperience: null,
      languages: [],
      memberships: [],
      consultationFeePaise: null,
      followUpFeePaise: null,
      appointmentDurationMin: 30,
      bookingNoticeHours: 2,
      advanceBookingDays: 30,
      weeklyAvailability: null,
      photoObjectKey: null,
      signatureObjectKey: null,
      departmentId: null,
      department: null,
      brandPrimaryColor: null,
      brandAccentColor: null,
      abdmFacilityId: null,
      offersTelemedicine: false,
      isFeatured: false,
      isDemo: false,
      promotedUntil: null,
      promoteRank: 0,
      runningLateMin: null,
      runningLateUntil: null,
      breakStartedAt: null,
      breakUntil: null,
      breakReason: null,
      messagesEnabled: false,
      messageWindowDays: 7,
      instantConsultEnabled: false,
      secondOpinionFeePaise: null,
      instantOnlineUntil: null,
      instantStartMin: null,
      instantEndMin: null,
      instantFeePaise: null,
      embedDomains: [],
      followUpFreeDays: 7,
      messageHours: null,
      patientCanCancel: true,
      patientCanReschedule: true,
      changeCutoffHours: 2,
      maxReschedules: 2,
      fullRefundHours: 24,
      lateRefundPercent: 50,
      paymentMode: "IN_HAND" as const,
      noShowDepositPaise: null,
      cancellationFeePaise: null,
      bufferMin: 0,
      averageRating: null,
      reviewCount: 0,
      landingTemplateId: null,
      landingTemplateOverrides: null,
      landingTemplate: null,
      onboardingStep: "PROFESSIONAL",
      offersHomeVisits: false,
      homeVisitFeePaise: null,
      homeVisitPincodes: [],
      acceptedInsurerIds: [],
      verificationStatus: "DRAFT",
      rejectionReason: null,
      submittedAt: null,
      reviewedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      specialities: [],
      qualifications: [],
      locations: [],
      documents: [],
      user: { id: "u1", email: "a@b.com", name: "A", phone: null },
    });
    expect(result.ok).toBe(false);
    expect(result.missing).toContain("displayName");
    expect(result.missing).toContain("medicalRegistrationDocument");
  });
});
