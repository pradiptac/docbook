import type { PrismaClient } from "@docbook/database";

type Db = Pick<
  PrismaClient,
  "userRole" | "patientProfile" | "auditLog" | "$transaction"
>;

/**
 * After Better Auth creates a user, assign default PATIENT role + profile.
 * Idempotent for retries.
 */
export async function provisionNewUser(
  db: Db,
  user: { id: string; email: string; name: string },
): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.userRole.upsert({
      where: {
        userId_role: { userId: user.id, role: "PATIENT" },
      },
      create: { userId: user.id, role: "PATIENT" },
      update: {},
    });

    await tx.patientProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id },
      update: {},
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "user.provisioned",
        entityType: "user",
        entityId: user.id,
        metadata: { email: user.email, name: user.name, roles: ["PATIENT"] },
      },
    });
  });
}
