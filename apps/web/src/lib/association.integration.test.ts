import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import {
  cancelAssociation,
  clinicAcceptRequest,
  clinicInviteDoctor,
  doctorAcceptInvite,
  doctorRequestAssociation,
  ensureDoctorProfile,
  ensureOwnedClinic,
  requireClinicOwnerAccess,
  saveClinicBranches,
  saveClinicOrganization,
} from "@docbook/business-logic";
import { auth } from "@/lib/auth";

const suffix = Date.now();
const doctorEmail = `assoc.doctor.${suffix}@example.com`;
const ownerEmail = `assoc.owner.${suffix}@example.com`;
const otherEmail = `assoc.other.${suffix}@example.com`;
const password = "Password123!";

describe("doctor–clinic associations integration", () => {
  let doctorUserId = "";
  let ownerUserId = "";
  let otherUserId = "";
  let doctorSlug = "";
  let clinicSlug = "";
  let branchId = "";
  let branchSlug = "";

  beforeAll(async () => {
    const doctor = await auth.api.signUpEmail({
      body: { name: "Assoc Doctor", email: doctorEmail, password },
    });
    doctorUserId = doctor.user.id;

    const owner = await auth.api.signUpEmail({
      body: { name: "Assoc Owner", email: ownerEmail, password },
    });
    ownerUserId = owner.user.id;

    const other = await auth.api.signUpEmail({
      body: { name: "Assoc Other", email: otherEmail, password },
    });
    otherUserId = other.user.id;

    const doctorProfile = await ensureDoctorProfile(prisma, {
      id: doctorUserId,
      name: "Assoc Doctor",
    });
    doctorSlug = doctorProfile.slug;

    await ensureOwnedClinic(prisma, {
      id: ownerUserId,
      name: "Assoc Owner",
      email: ownerEmail,
    });
    const clinic = await saveClinicOrganization(prisma, ownerUserId, {
      name: `Assoc Clinic ${suffix}`,
      contactEmail: ownerEmail,
      contactPhone: "+919876543210",
    });
    clinicSlug = clinic.slug;

    const withBranches = await saveClinicBranches(prisma, ownerUserId, {
      branches: [
        {
          name: "Main",
          addressLine1: "1 Main Road",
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
    branchId = withBranches.branches[0]!.id;
    branchSlug = withBranches.branches[0]!.slug;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [doctorEmail, ownerEmail, otherEmail] } },
    });
    await prisma.$disconnect();
  });

  it("invites doctor, blocks duplicates, accepts, blocks replay", async () => {
    const { association, inviteToken } = await clinicInviteDoctor(
      prisma,
      ownerUserId,
      {
        doctorSlug,
        clinicBranchId: branchId,
        type: "VISITING",
        expiresInDays: 7,
      },
    );
    expect(association.status).toBe("INVITED");
    expect(inviteToken).toBeTruthy();

    await expect(
      clinicInviteDoctor(prisma, ownerUserId, {
        doctorSlug,
        clinicBranchId: branchId,
        type: "VISITING",
      }),
    ).rejects.toMatchObject({ code: "ASSOCIATION_DUPLICATE" });

    await ensureDoctorProfile(prisma, {
      id: otherUserId,
      name: "Assoc Other",
    });
    await expect(
      doctorAcceptInvite(prisma, otherUserId, association.id, inviteToken),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const active = await doctorAcceptInvite(
      prisma,
      doctorUserId,
      association.id,
      inviteToken,
    );
    expect(active.status).toBe("ACTIVE");

    await expect(
      doctorAcceptInvite(prisma, doctorUserId, association.id, inviteToken),
    ).rejects.toMatchObject({ code: "ASSOCIATION_INVALID_STATE" });
  });

  it("expires invites and rejects accept", async () => {
    // End previous so partial unique allows a new open row
    const open = await prisma.clinicDoctorAssociation.findFirst({
      where: {
        doctorProfileId: (await prisma.doctorProfile.findUniqueOrThrow({
          where: { userId: doctorUserId },
        })).id,
        clinicBranchId: branchId,
        status: { in: ["INVITED", "REQUESTED", "ACTIVE"] },
      },
    });
    if (open) {
      await prisma.clinicDoctorAssociation.update({
        where: { id: open.id },
        data: { status: "ENDED", endedAt: new Date(), inviteTokenHash: null },
      });
    }

    const { association, inviteToken } = await clinicInviteDoctor(
      prisma,
      ownerUserId,
      {
        doctorSlug,
        clinicBranchId: branchId,
        type: "CONSULTANT",
        expiresInDays: 1,
      },
    );

    await prisma.clinicDoctorAssociation.update({
      where: { id: association.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    await expect(
      doctorAcceptInvite(prisma, doctorUserId, association.id, inviteToken),
    ).rejects.toMatchObject({ code: "ASSOCIATION_EXPIRED" });
  });

  it("supports doctor request → clinic accept, and cancel", async () => {
    // Clear open rows on this branch for doctor
    await prisma.clinicDoctorAssociation.updateMany({
      where: {
        clinicBranchId: branchId,
        status: { in: ["INVITED", "REQUESTED", "ACTIVE"] },
      },
      data: { status: "ENDED", endedAt: new Date(), inviteTokenHash: null },
    });

    const requested = await doctorRequestAssociation(prisma, doctorUserId, {
      clinicSlug,
      branchSlug,
      type: "PERMANENT",
      message: "Please add me",
    });
    expect(requested.status).toBe("REQUESTED");

    await expect(
      doctorRequestAssociation(prisma, doctorUserId, {
        clinicSlug,
        branchSlug,
        type: "PERMANENT",
      }),
    ).rejects.toMatchObject({ code: "ASSOCIATION_DUPLICATE" });

    const cancelled = await cancelAssociation(
      prisma,
      doctorUserId,
      requested.id,
      "doctor",
    );
    expect(cancelled.status).toBe("CANCELLED");

    const again = await doctorRequestAssociation(prisma, doctorUserId, {
      clinicSlug,
      branchSlug,
      type: "PERMANENT",
    });
    const accepted = await clinicAcceptRequest(
      prisma,
      ownerUserId,
      again.id,
    );
    expect(accepted.status).toBe("ACTIVE");

    await expect(
      requireClinicOwnerAccess(prisma, otherUserId, accepted.clinicId),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
