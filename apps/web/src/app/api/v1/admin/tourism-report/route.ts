import { prisma } from "@docbook/database";
import { getTourismReadiness, getTourismReport } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: how medical travel goes (?days=7|30|90|365), trips that need attention and what is ready. Counts and case numbers only. */
export async function GET(request: Request) {
  return meRoute(
    async (userId) => {
      const days = Number(new URL(request.url).searchParams.get("days") ?? 30);
      const [report, readiness] = await Promise.all([getTourismReport(prisma, userId, days), getTourismReadiness(prisma, userId)]);
      return { report, readiness };
    },
    { roles: ["SUPER_ADMIN"] },
  );
}
