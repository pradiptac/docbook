import type { PrismaClient } from "@docbook/database";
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
      image: user.image,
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
