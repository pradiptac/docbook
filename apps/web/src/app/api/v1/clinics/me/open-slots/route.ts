import { prisma } from "@docbook/database";
import { offerSlot, openSlots } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";
import { clinicScope } from "@/lib/growth-scope";

/** Free slots over the next 3 days per doctor, with waitlisted patients and recall counts. */
export async function GET() {
  return meRoute(
    async (userId) => openSlots(prisma, await clinicScope(userId)),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}

/** Offer a free slot to a waitlisted patient. Body: `waitlistId`, `startsAt` (ISO). */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute(
    async (userId) => offerSlot(prisma, await clinicScope(userId), body),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
