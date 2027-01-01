import type { PrismaClient } from "@docbook/database";
import { isPlaceholderEmail } from "./account-identity";
import type { MeResponse, UserRole } from "@docbook/shared-types";

export async function getMePayload(
  db: PrismaClient,
  userId: string,
): Promise<MeResponse | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      roles: true,
      patientProfile: true,
      doctorProfile: true,
      clinicMemberships: true,
    },
  });

  if (!user) return null;

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      phone: user.phone,
      phoneVerified: Boolean(user.phone && user.phoneVerifiedAt),
      emailIsPlaceholder: isPlaceholderEmail(user.email),
      // A doctor is shown with the photo their patients see.
      image: user.doctorProfile?.photoObjectKey
        ? `/api/v1/doctors/me/photo?v=${encodeURIComponent(user.doctorProfile.photoObjectKey.slice(-12))}`
        : user.image,
      hasOwnPhoto: Boolean(user.image),
      preferredLocale: user.preferredLocale,
    },
    roles: user.roles.map((r) => r.role as UserRole),
    patientProfileId: user.patientProfile?.id ?? null,
    doctorProfileId: user.doctorProfile?.id ?? null,
    clinicMemberships: user.clinicMemberships.map((m) => ({
      clinicId: m.clinicId,
      role: m.role,
    })),
  };
}
