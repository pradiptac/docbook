import { prisma } from "@docbook/database";
import { endBreak, getBreak, startBreak } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

const ROLES = ["DOCTOR", "CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"] as const;

const doctorIdFrom = (request: Request) => new URL(request.url).searchParams.get("doctorProfileId");

/** Current short break for the signed-in doctor, or `?doctorProfileId=` for a clinic's doctor. */
export async function GET(request: Request) {
  return meRoute((userId) => getBreak(prisma, userId, doctorIdFrom(request)), { roles: [...ROLES] });
}

/**
 * Start a short break: `{ minutes: 10 | 15 | 30 | 45 | 60 | null, reason?: "emergency" | "ward" | "personal" | "lunch", doctorProfileId? }`.
 * `minutes: null` means until they're back. Patients due in the window get a gentle notice.
 */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return startBreak(prisma, userId, {
        doctorProfileId: typeof b.doctorProfileId === "string" ? b.doctorProfileId : null,
        minutes: b.minutes == null ? null : Number(b.minutes),
        reason: typeof b.reason === "string" ? b.reason : null,
      });
    },
    { roles: [...ROLES] },
  );
}

/** End the break now ("I'm back"). `?doctorProfileId=` for a clinic's doctor. */
export async function DELETE(request: Request) {
  return meRoute((userId) => endBreak(prisma, userId, { doctorProfileId: doctorIdFrom(request) }), { roles: [...ROLES] });
}
