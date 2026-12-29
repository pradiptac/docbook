import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import {
  ensureOwnedClinic,
  getPublicClinicBySlug,
  requireClinicOwnerAccess,
  saveClinicBranches,
  saveClinicOrganization,
  setClinicVerificationStatus,
  submitClinicForReview,
  uploadClinicDocument,
} from "@docbook/business-logic";
import { auth } from "@/lib/auth";

const suffix = Date.now();
const ownerEmail = `clinic.owner.${suffix}@example.com`;
const otherEmail = `clinic.other.${suffix}@example.com`;
const password = "Password123!";

describe("clinic onboarding integration", () => {
  let ownerId = "";
  let otherId = "";
  let clinicId = "";

  beforeAll(async () => {
    const owner = await auth.api.signUpEmail({
      body: { name: "Clinic Owner", email: ownerEmail, password },
    });
    ownerId = owner.user.id;

    const other = await auth.api.signUpEmail({
      body: { name: "Other User", email: otherEmail, password },
    });
    otherId = other.user.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [ownerEmail, otherEmail] } },
    });
    await prisma.$disconnect();
  });

  it("creates a single owned clinic idempotently", async () => {
    const first = await ensureOwnedClinic(prisma, {
      id: ownerId,
      name: "Clinic Owner",
      email: ownerEmail,
    });
    const second = await ensureOwnedClinic(prisma, {
      id: ownerId,
      name: "Clinic Owner",
      email: ownerEmail,
    });
    expect(first.id).toBe(second.id);
    clinicId = first.id;

    const roles = await prisma.userRole.findMany({ where: { userId: ownerId } });
    expect(roles.map((r) => r.role).sort()).toEqual([
      "CLINIC_OWNER",
      "PATIENT",
    ]);
  });

  it("rejects cross-tenant clinic access", async () => {
    await expect(
      requireClinicOwnerAccess(prisma, otherId, clinicId),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("saves draft steps and submits for review", async () => {
    await saveClinicOrganization(prisma, ownerId, {
      name: `Care Clinic ${suffix}`,
      legalName: `Care Clinic Pvt Ltd ${suffix}`,
      description: "Multi-branch clinic",
      gstin: "29ABCDE1234F1Z5",
      contactEmail: ownerEmail,
      contactPhone: "+919876543210",
    });

    await saveClinicBranches(prisma, ownerId, {
      branches: [
        {
          name: "Indiranagar",
          addressLine1: "100 100 Feet Road",
          city: "Bengaluru",
          state: "Karnataka",
          pinCode: "560038",
            latitude: 12.9716,
            longitude: 77.5946,
            googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
          isPrimary: true,
        },
        {
          name: "Koramangala",
          addressLine1: "5th Block",
          city: "Bengaluru",
          state: "Karnataka",
          pinCode: "560095",
            latitude: 12.9716,
            longitude: 77.5946,
            googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
        },
      ],
    });

    await uploadClinicDocument(prisma, ownerId, {
      type: "GST_CERTIFICATE",
      fileName: "gst.pdf",
      contentType: "application/pdf",
      body: Buffer.from(
        "%PDF-1.4\n1 0 obj <</Type /Catalog /Pages 2 0 R>> endobj\n2 0 obj <</Type /Pages /Kids [3 0 R] /Count 1>> endobj\n3 0 obj <</Type /Page /Parent 2 0 R /MediaBox [0 0 200 200]>> endobj\ntrailer <</Root 1 0 R /Size 4>>\n%%EOF\n",
      ),
    });

    const submitted = await submitClinicForReview(prisma, ownerId);
    expect(submitted.verificationStatus).toBe("PENDING");
    expect(submitted.branches).toHaveLength(2);

    const publicBefore = await getPublicClinicBySlug(prisma, submitted.slug);
    expect(publicBefore).toBeNull();

    await setClinicVerificationStatus(prisma, submitted.id, "APPROVED", ownerId);
    const publicAfter = await getPublicClinicBySlug(prisma, submitted.slug);
    expect(publicAfter?.name).toContain("Care Clinic");
  });
});
