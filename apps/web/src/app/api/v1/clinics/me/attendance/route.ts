import { prisma } from "@docbook/database";
import { attendanceDay } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Owner: everyone's roster shifts against check-ins for one day. Query: `date` (YYYY-MM-DD, default today IST). */
export async function GET(request: Request) {
  const date = new URL(request.url).searchParams.get("date");
  return meRoute((userId) => attendanceDay(prisma, userId, date), {
    roles: ["CLINIC_OWNER", "CLINIC_STAFF"],
  });
}
