import { prisma } from "@docbook/database";
import {
  clinicProcedures,
  ownedClinicIdOrThrow,
} from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan J3: procedures planned from the owner's clinic visits: upcoming, in recovery (summaries only, no photos or notes), outcomes and a per-doctor split. */
export async function GET() {
  return meRoute(
    async (userId) =>
      clinicProcedures(prisma, await ownedClinicIdOrThrow(prisma, userId)),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
