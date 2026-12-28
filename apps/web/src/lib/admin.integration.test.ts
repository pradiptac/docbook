import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import {
  adminGrantPlan,
  createSpeciality,
  decideDoctorVerification,
  deleteSpeciality,
  ensureDoctorProfile,
  listAuditLogs,
  updateAdminPlan,
} from "@docbook/business-logic";
import { auth } from "@/lib/auth";
import { removeTestUsers } from "@/lib/test-users";

const suffix = Date.now();
const adminEmail = `admin.phase10.${suffix}@example.com`;
const doctorEmail = `doctor.phase10.${suffix}@example.com`;
const password = "Password123!";

describe("admin panel integration", () => {
  let adminUserId = "";
  let doctorUserId = "";
  let doctorProfileId = "";

  beforeAll(async () => {
    const admin = await auth.api.signUpEmail({
      body: { name: "Phase10 Admin", email: adminEmail, password },
    });
    adminUserId = admin.user.id;
    await prisma.userRole.upsert({
      where: {
        userId_role: { userId: adminUserId, role: "SUPER_ADMIN" },
      },
      create: { userId: adminUserId, role: "SUPER_ADMIN" },
      update: {},
    });

    const doctor = await auth.api.signUpEmail({
      body: { name: "Phase10 Doctor", email: doctorEmail, password },
    });
    doctorUserId = doctor.user.id;
    await prisma.userRole.upsert({
      where: { userId_role: { userId: doctorUserId, role: "DOCTOR" } },
      create: { userId: doctorUserId, role: "DOCTOR" },
      update: {},
    });

    const profile = await ensureDoctorProfile(prisma, {
      id: doctorUserId,
      name: "Phase10 Doctor",
    });
    doctorProfileId = profile.id;

    const speciality = await prisma.speciality.findFirst();
    if (!speciality) throw new Error("specialities not seeded");

    await prisma.doctorProfile.update({
      where: { id: doctorProfileId },
      data: {
        displayName: "Phase10 Doctor",
        registrationCouncil: "NMC",
        registrationNumber: `P10${suffix}`,
        registrationYear: 2019,
        yearsExperience: 4,
        languages: ["en"],
        verificationStatus: "PENDING",
        submittedAt: new Date(),
        onboardingStep: "SUBMITTED",
        specialities: { create: { specialityId: speciality.id } },
        qualifications: {
          create: {
            degree: "MBBS",
            institution: "Test College",
            year: 2016,
          },
        },
        locations: {
          create: {
            name: "Home clinic",
            addressLine1: "12 MG Road",
            city: "Bengaluru",
            state: "KA",
            pinCode: "560001",
          },
        },
      },
    });
  });

  afterAll(async () => {
    await removeTestUsers([adminEmail, doctorEmail]);
  });

  it("approves doctor with free plan and audit trail", async () => {
    const approved = await decideDoctorVerification(
      prisma,
      doctorProfileId,
      adminUserId,
      "approve",
    );
    expect(approved.verificationStatus).toBe("APPROVED");

    const sub = await prisma.subscription.findFirst({
      where: {
        doctorProfileId,
        status: { in: ["ACTIVE", "TRIALING"] },
      },
      include: { plan: true },
    });
    expect(sub?.plan.code).toBe("doctor_free");

    const logs = await listAuditLogs(prisma, {
      entityId: doctorProfileId,
      action: "verification_approved",
    });
    expect(logs.some((l) => l.actor?.id === adminUserId)).toBe(true);
  });

  it("grants complimentary plan with audit", async () => {
    const granted = await adminGrantPlan(
      prisma,
      {
        planCode: "doctor_basic",
        ownerKind: "doctor",
        ownerId: doctorProfileId,
      },
      adminUserId,
    );
    expect(granted.plan.code).toBe("doctor_basic");

    const logs = await listAuditLogs(prisma, {
      entityId: granted.id,
      action: "plan_granted",
    });
    expect(logs.length).toBeGreaterThan(0);
  });

  it("updates plan without rewriting invoice snapshots", async () => {
    const plan = await prisma.subscriptionPlan.findUniqueOrThrow({
      where: { code: "doctor_basic" },
    });
    const payment = await prisma.payment.create({
      data: {
        provider: "sandbox",
        amountPaise: 49900,
        purpose: "SUBSCRIPTION",
        status: "PAID",
        idempotencyKey: `admin_inv_${suffix}`,
        payerUserId: adminUserId,
        planId: plan.id,
      },
    });
    const invoice = await prisma.invoice.create({
      data: {
        paymentId: payment.id,
        invoiceNumber: `INV-P10-${suffix}`,
        amountPaise: 49900,
        planSnapshot: {
          code: plan.code,
          name: plan.name,
          pricePaise: plan.pricePaise,
        },
      },
    });

    const before = invoice.planSnapshot;
    await updateAdminPlan(
      prisma,
      plan.id,
      { name: "Doctor Basic Temp", pricePaise: 59900 },
      adminUserId,
    );
    const after = await prisma.invoice.findUniqueOrThrow({
      where: { id: invoice.id },
    });
    expect(after.planSnapshot).toEqual(before);

    await updateAdminPlan(
      prisma,
      plan.id,
      { name: "Doctor Basic", pricePaise: 49900 },
      adminUserId,
    );
  });

  it("creates and deletes unused speciality", async () => {
    const created = await createSpeciality(
      prisma,
      { name: `Phase10 Spec ${suffix}` },
      adminUserId,
    );
    await deleteSpeciality(prisma, created.id, adminUserId);
    const gone = await prisma.speciality.findUnique({
      where: { id: created.id },
    });
    expect(gone).toBeNull();
  });
});
