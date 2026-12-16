import type { PrismaClient } from "@docbook/database";
import type { LinkAbhaInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { getAbdmProvider } from "./provider";

async function requirePatientProfile(db: PrismaClient, userId: string) {
  const profile = await db.patientProfile.findUnique({
    where: { userId },
  });
  if (!profile) {
    throw new AuthorizationError(
      "PATIENT_PROFILE_MISSING",
      "Patient profile is required to link ABHA.",
      404,
    );
  }
  return profile;
}

export async function getPatientAbha(db: PrismaClient, userId: string) {
  const profile = await requirePatientProfile(db, userId);
  return {
    abhaNumber: profile.abhaNumber,
    abhaAddress: profile.abhaAddress,
    abhaLinkedAt: profile.abhaLinkedAt?.toISOString() ?? null,
    abhaVerified: profile.abhaVerified,
  };
}

export async function linkPatientAbha(
  db: PrismaClient,
  userId: string,
  input: LinkAbhaInput,
) {
  const profile = await requirePatientProfile(db, userId);
  const provider = getAbdmProvider();
  const result = await provider.link({
    abhaNumber: input.abhaNumber,
    abhaAddress: input.abhaAddress,
  });

  const abhaNumber = result.abhaNumber ?? profile.abhaNumber;
  const abhaAddress = result.abhaAddress ?? profile.abhaAddress;

  if (abhaNumber) {
    const taken = await db.patientProfile.findFirst({
      where: {
        abhaNumber,
        NOT: { id: profile.id },
      },
      select: { id: true },
    });
    if (taken) {
      throw new AuthorizationError(
        "ABHA_IN_USE",
        "This ABHA number is already linked to another Docbook account.",
        409,
      );
    }
  }

  const updated = await db.$transaction(async (tx) => {
    const row = await tx.patientProfile.update({
      where: { id: profile.id },
      data: {
        abhaNumber,
        abhaAddress,
        abhaLinkedAt: new Date(),
        abhaVerified: result.verified,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "abdm.abha_linked",
        entityType: "patient_profile",
        entityId: profile.id,
        metadata: {
          provider: result.provider,
          referenceId: result.referenceId,
          verified: result.verified,
          abhaNumber: abhaNumber ? `${abhaNumber.slice(0, 2)}****` : null,
          abhaAddress,
        },
      },
    });
    return row;
  });

  return {
    abhaNumber: updated.abhaNumber,
    abhaAddress: updated.abhaAddress,
    abhaLinkedAt: updated.abhaLinkedAt?.toISOString() ?? null,
    abhaVerified: updated.abhaVerified,
    provider: result.provider,
  };
}

export async function unlinkPatientAbha(db: PrismaClient, userId: string) {
  const profile = await requirePatientProfile(db, userId);
  await db.$transaction(async (tx) => {
    await tx.patientProfile.update({
      where: { id: profile.id },
      data: {
        abhaNumber: null,
        abhaAddress: null,
        abhaLinkedAt: null,
        abhaVerified: false,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "abdm.abha_unlinked",
        entityType: "patient_profile",
        entityId: profile.id,
      },
    });
  });
  return {
    abhaNumber: null,
    abhaAddress: null,
    abhaLinkedAt: null,
    abhaVerified: false,
  };
}
