import { prisma } from "@docbook/database";
import { getDoctorReach } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Doctor: sponsored listing packages, campaigns and 30-day views and clicks. */
export async function GET() {
  return meRoute((userId) => getDoctorReach(prisma, userId), { roles: ["DOCTOR"] });
}
