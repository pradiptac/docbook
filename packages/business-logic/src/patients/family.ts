import type { PrismaClient } from "@docbook/database";
import type { CreateFamilyMemberInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";

async function requirePatientProfile(db: PrismaClient, userId: string) {
  const profile = await db.patientProfile.findUnique({
    where: { userId },
  });
  if (!profile) {
    throw new AuthorizationError(
      "PATIENT_PROFILE_MISSING",
      "Patient profile not found.",
      404,
    );
  }
  return profile;
}

export async function ensureSelfFamilyMember(
  db: PrismaClient,
  userId: string,
  fullName: string,
) {
  const profile = await requirePatientProfile(db, userId);
  const selves = await db.patientFamilyMember.findMany({
    where: { patientProfileId: profile.id, relationship: "SELF" },
    orderBy: { createdAt: "asc" },
  });
  const [existing, ...dupes] = selves;
  if (dupes.length > 0) {
    await db.patientFamilyMember.deleteMany({
      where: { id: { in: dupes.map((d) => d.id) } },
    });
  }
  if (existing) {
    if (existing.fullName !== fullName) {
      return db.patientFamilyMember.update({
        where: { id: existing.id },
        data: { fullName },
      });
    }
    return existing;
  }
  try {
    return await db.patientFamilyMember.create({
      data: {
        patientProfileId: profile.id,
        fullName,
        relationship: "SELF",
      },
    });
  } catch {
    // Concurrent ensure — re-read the winner.
    const raced = await db.patientFamilyMember.findFirst({
      where: { patientProfileId: profile.id, relationship: "SELF" },
      orderBy: { createdAt: "asc" },
    });
    if (raced) return raced;
    throw new AuthorizationError(
      "FAMILY_SELF_CREATE_FAILED",
      "Could not create self family member.",
      500,
    );
  }
}

export async function listFamilyMembers(db: PrismaClient, userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  await ensureSelfFamilyMember(db, userId, user?.name || "Self");
  const profile = await requirePatientProfile(db, userId);
  return db.patientFamilyMember.findMany({
    where: { patientProfileId: profile.id },
    orderBy: [{ relationship: "asc" }, { createdAt: "asc" }],
  });
}

export async function createFamilyMember(
  db: PrismaClient,
  userId: string,
  input: CreateFamilyMemberInput,
) {
  const profile = await requirePatientProfile(db, userId);
  return db.patientFamilyMember.create({
    data: {
      patientProfileId: profile.id,
      fullName: input.fullName,
      relationship: input.relationship,
      dateOfBirth: input.dateOfBirth
        ? new Date(`${input.dateOfBirth}T00:00:00.000Z`)
        : null,
      sex: input.sex ?? null,
    },
  });
}

export async function assertFamilyMemberOwned(
  db: PrismaClient,
  userId: string,
  familyMemberId: string,
) {
  const profile = await requirePatientProfile(db, userId);
  const member = await db.patientFamilyMember.findFirst({
    where: { id: familyMemberId, patientProfileId: profile.id },
  });
  if (!member) {
    throw new AuthorizationError(
      "FAMILY_MEMBER_NOT_FOUND",
      "Family member not found.",
      404,
    );
  }
  return member;
}

export function toFamilyMemberDto(row: {
  id: string;
  fullName: string;
  relationship: string;
  dateOfBirth: Date | null;
}) {
  return {
    id: row.id,
    fullName: row.fullName,
    relationship: row.relationship,
    dateOfBirth: row.dateOfBirth
      ? row.dateOfBirth.toISOString().slice(0, 10)
      : null,
  };
}
