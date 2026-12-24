import { prisma } from "@docbook/database";
import { visitBrief } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Pre-visit brief for one of your visits (`?appointmentId=`). */
export async function GET(request: Request) {
  const appointmentId =
    new URL(request.url).searchParams.get("appointmentId") ?? "";
  return meRoute((userId) => visitBrief(prisma, userId, appointmentId), {
    roles: ["DOCTOR"],
  });
}
