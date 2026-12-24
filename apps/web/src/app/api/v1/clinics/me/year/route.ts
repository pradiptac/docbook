import { prisma } from "@docbook/database";
import {
  clinicYear,
  ownedClinicIdOrThrow,
  reviewYear,
} from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** The owner's clinic year: visits, no-shows, recall bookings, feedback, stock. Query: `y`. */
export async function GET(request: Request) {
  const y = Number(new URL(request.url).searchParams.get("y")) || reviewYear();
  return meRoute(
    async (userId) =>
      clinicYear(
        prisma,
        await ownedClinicIdOrThrow(prisma, userId),
        Math.min(Math.max(y, 2000), 2100),
      ),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
