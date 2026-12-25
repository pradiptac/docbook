import { prisma } from "@docbook/database";
import { AuthorizationError, setRunningLateFor } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/**
 * Plan G1: the front desk says one of its doctors is running late.
 * `{ doctorProfileId, minutes: 15 | 30 | 45 | 60 | 90 | null }`; null = back on time.
 * Patients still due today are told, and their live queue estimates move.
 */
export async function PUT(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      if (typeof b.doctorProfileId !== "string" || !b.doctorProfileId) {
        throw new AuthorizationError(
          "VALIDATION_ERROR",
          "Choose a doctor.",
          400,
        );
      }
      const minutes = b.minutes == null ? null : Number(b.minutes);
      if (minutes != null && ![15, 30, 45, 60, 90].includes(minutes)) {
        throw new AuthorizationError(
          "VALIDATION_ERROR",
          "Choose 15, 30, 45, 60 or 90 minutes.",
          400,
        );
      }
      return setRunningLateFor(prisma, userId, b.doctorProfileId, minutes);
    },
    { roles: ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"] },
  );
}
