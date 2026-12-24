import { describe, expect, it } from "vitest";
import { canSubmitClinic } from "./service";
import { slugifyClinicName } from "./slug";

describe("slugifyClinicName", () => {
  it("normalizes clinic names", () => {
    expect(slugifyClinicName("Care & Cure Clinic")).toBe("care-cure-clinic");
  });
});

describe("canSubmitClinic", () => {
  it("reports missing fields", () => {
    const result = canSubmitClinic({
      id: "c1",
      name: "",
      slug: "c",
      slugChangedAt: null,
      legalName: null,
      description: null,
      gstin: null,
      registrationNumber: null,
      contactEmail: null,
      contactPhone: null,
      websiteUrl: null,
      logoObjectKey: null,
      letterheadTagline: null,
      letterheadFooter: null,
      abdmFacilityId: null,
      brandPrimaryColor: null,
      brandAccentColor: null,
      ssoIssuerUrl: null,
      ssoClientId: null,
      ssoClientSecretEnc: null,
      isSandbox: false,
      isDemo: false,
      sandboxExpiresAt: null,
      onboardingStep: "ORGANIZATION",
      verificationStatus: "DRAFT",
      rejectionReason: null,
      submittedAt: null,
      reviewedAt: null,
      customDomain: null,
      visitPolicyOn: false,
      patientCanCancel: true,
      patientCanReschedule: true,
      changeCutoffHours: 2,
      maxReschedules: 2,
      fullRefundHours: 24,
      lateRefundPercent: 50,
      paymentMode: "IN_HAND" as const,
      isLab: false,
      labCollectionPincodes: [],
      labCollectionFeePaise: 0,
      labNoticeHours: 2,
      embedDomains: [],
      customDomainVerifiedAt: null,
      additionalGstins: null,
      currency: "INR",
      acceptedInsurerIds: [],
      facilityType: "CLINIC",
      averageRating: null,
      reviewCount: 0,
      landingTemplateId: null,
      landingTemplateOverrides: null,
      landingTemplate: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      branches: [],
      documents: [],
      departments: [],
      memberships: [],
    });
    expect(result.ok).toBe(false);
    expect(result.missing).toContain("name");
    expect(result.missing).toContain("branches");
    expect(result.missing).toContain("gstOrTradeLicenseDocument");
  });
});
