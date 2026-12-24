import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  ownedClinicIdOrThrow,
  type RecallScope,
} from "@docbook/business-logic";

/** Recall / slot / no-show scope for the signed-in doctor. */
export async function doctorScope(userId: string): Promise<RecallScope> {
  const d = await prisma.doctorProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!d)
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  return { doctorProfileId: d.id };
}

/** The same for the clinic the signed-in owner runs. */
export async function clinicScope(userId: string): Promise<RecallScope> {
  return { clinicId: await ownedClinicIdOrThrow(prisma, userId) };
}
