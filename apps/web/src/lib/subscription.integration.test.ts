import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import {
  EntitlementError,
  assertWithinLimit,
  ensureDoctorProfile,
  ensureFreeSubscription,
  ensureOwnedClinic,
  getCurrentSubscription,
  getEntitlements,
  grantPlanByCode,
  recordUsage,
  saveClinicBranches,
  saveClinicOrganization,
  setDoctorVerificationStatus,
} from "@docbook/business-logic";
import { auth } from "@/lib/auth";

const suffix = Date.now();
const doctorEmail = `sub.doctor.${suffix}@example.com`;
const clinicEmail = `sub.clinic.${suffix}@example.com`;
const password = "Password123!";

describe("subscriptions & entitlements integration", () => {
  let doctorUserId = "";
  let doctorProfileId = "";
  let clinicUserId = "";
  let clinicId = "";

  beforeAll(async () => {
    const doctor = await auth.api.signUpEmail({
      body: { name: "Sub Doctor", email: doctorEmail, password },
    });
    doctorUserId = doctor.user.id;

    const clinicOwner = await auth.api.signUpEmail({
      body: { name: "Sub Clinic Owner", email: clinicEmail, password },
    });
    clinicUserId = clinicOwner.user.id;

    const doctorProfile = await ensureDoctorProfile(prisma, {
      id: doctorUserId,
      name: "Sub Doctor",
    });
    doctorProfileId = doctorProfile.id;

    await ensureOwnedClinic(prisma, {
      id: clinicUserId,
      name: "Sub Clinic Owner",
      email: clinicEmail,
    });
    const clinic = await saveClinicOrganization(prisma, clinicUserId, {
      name: `Sub Clinic ${suffix}`,
      contactEmail: clinicEmail,
      contactPhone: "+919876543210",
    });
    clinicId = clinic.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [doctorEmail, clinicEmail] } },
    });
    await prisma.$disconnect();
  });

  it("assigns free doctor plan on approval", async () => {
    await setDoctorVerificationStatus(
      prisma,
      doctorProfileId,
      "APPROVED",
      doctorUserId,
    );
    const sub = await getCurrentSubscription(prisma, {
      kind: "doctor",
      doctorProfileId,
    });
    expect(sub?.plan.code).toBe("doctor_free");
    expect(sub?.status).toBe("ACTIVE");

    const again = await ensureFreeSubscription(prisma, {
      kind: "doctor",
      doctorProfileId,
    });
    expect(again.id).toBe(sub!.id);
  });

  it("exposes entitlements from DB features (no plan-name checks)", async () => {
    const { entitlements, plan } = await getEntitlements(prisma, {
      kind: "doctor",
      doctorProfileId,
    });
    expect(plan?.isPlaceholder).toBe(false);
    const bookings = entitlements.find(
      (e) => e.featureKey === "max_monthly_bookings",
    );
    expect(bookings?.enabled).toBe(true);
    expect(bookings?.limit).toBe(50);
  });

  it("enforces max_branches inventory limit", async () => {
    await ensureFreeSubscription(prisma, { kind: "clinic", clinicId });

    await expect(
      saveClinicBranches(prisma, clinicUserId, {
        branches: [
          {
            name: "A",
            addressLine1: "1 A St",
            city: "Pune",
            state: "Maharashtra",
            pinCode: "411001",
            latitude: 12.9716,
            longitude: 77.5946,
            googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
            isPrimary: true,
          },
          {
            name: "B",
            addressLine1: "2 B St",
            city: "Pune",
            state: "Maharashtra",
            pinCode: "411002",
            latitude: 12.9716,
            longitude: 77.5946,
            googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
          },
          {
            name: "C",
            addressLine1: "3 C St",
            city: "Pune",
            state: "Maharashtra",
            pinCode: "411003",
            latitude: 12.9716,
            longitude: 77.5946,
            googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
          },
        ],
      }),
    ).rejects.toBeInstanceOf(EntitlementError);

    await saveClinicBranches(prisma, clinicUserId, {
      branches: [
        {
          name: "A",
          addressLine1: "1 A St",
          city: "Pune",
          state: "Maharashtra",
          pinCode: "411001",
          latitude: 12.9716,
          longitude: 77.5946,
          googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
          isPrimary: true,
        },
      ],
    });
  });

  it("handles concurrent metered usage without exceeding limit", async () => {
    const racePlan = await prisma.subscriptionPlan.upsert({
      where: { code: "doctor_race_test" },
      create: {
        code: "doctor_race_test",
        name: "Doctor Race Test",
        audience: "DOCTOR",
        isActive: true,
        isDefaultFree: false,
        isPlaceholder: true,
        sortOrder: 99,
        features: {
          create: [
            {
              featureKey: "max_monthly_bookings",
              enabled: true,
              limitValue: 5,
            },
            {
              featureKey: "public_profile",
              enabled: true,
              limitValue: null,
            },
          ],
        },
      },
      update: { isActive: true },
    });
    await prisma.planFeature.upsert({
      where: {
        planId_featureKey: {
          planId: racePlan.id,
          featureKey: "max_monthly_bookings",
        },
      },
      create: {
        planId: racePlan.id,
        featureKey: "max_monthly_bookings",
        enabled: true,
        limitValue: 5,
      },
      update: { enabled: true, limitValue: 5 },
    });

    await grantPlanByCode(
      prisma,
      { kind: "doctor", doctorProfileId },
      "doctor_race_test",
      doctorUserId,
    );

    await prisma.usageCounter.deleteMany({
      where: {
        doctorProfileId,
        featureKey: "max_monthly_bookings",
      },
    });

    const owner = { kind: "doctor" as const, doctorProfileId };
    const attempts = Array.from({ length: 12 }, () =>
      recordUsage(prisma, owner, "max_monthly_bookings", 1).then(
        (r) => ({ ok: true as const, count: r.count }),
        (err) => ({
          ok: false as const,
          err,
        }),
      ),
    );

    const results = await Promise.all(attempts);
    const successes = results.filter((r) => r.ok);
    const failures = results.filter((r) => !r.ok);

    expect(successes).toHaveLength(5);
    expect(failures.length).toBeGreaterThan(0);
    expect(
      failures.every((f) => !f.ok && f.err instanceof EntitlementError),
    ).toBe(true);

    const usage = await prisma.usageCounter.findFirst({
      where: { doctorProfileId, featureKey: "max_monthly_bookings" },
    });
    expect(usage?.count).toBe(5);

    // Restore free plan for later assertions
    await grantPlanByCode(
      prisma,
      { kind: "doctor", doctorProfileId },
      "doctor_free",
      doctorUserId,
    );
  });

  it("assertWithinLimit rejects over-cap inventory", async () => {
    await expect(
      assertWithinLimit(
        prisma,
        { kind: "clinic", clinicId },
        "max_branches",
        3,
      ),
    ).rejects.toMatchObject({
      code: "PLAN_LIMIT_REACHED",
      feature: "max_branches",
    });
  });

  it("grantPlanByCode switches active subscription", async () => {
    // Create a second active plan for doctor to grant
    const paid = await prisma.subscriptionPlan.upsert({
      where: { code: "doctor_basic_placeholder" },
      create: {
        code: "doctor_basic_placeholder",
        name: "Doctor Basic (placeholder)",
        audience: "DOCTOR",
        isActive: true,
        isDefaultFree: false,
        isPlaceholder: true,
        sortOrder: 10,
        features: {
          create: [
            {
              featureKey: "max_monthly_bookings",
              enabled: true,
              limitValue: 200,
            },
            {
              featureKey: "public_profile",
              enabled: true,
              limitValue: null,
            },
          ],
        },
      },
      update: { isActive: true },
    });

    const granted = await grantPlanByCode(
      prisma,
      { kind: "doctor", doctorProfileId },
      paid.code,
      doctorUserId,
    );
    expect(granted.plan.code).toBe("doctor_basic_placeholder");

    const current = await getCurrentSubscription(prisma, {
      kind: "doctor",
      doctorProfileId,
    });
    expect(current?.id).toBe(granted.id);
  });
});
