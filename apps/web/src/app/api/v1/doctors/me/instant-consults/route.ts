import { prisma } from "@docbook/database";
import { getDoctorInstantQueue } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Doctor: instant consult settings, waiting requests they can take, active chats and open follow-ups. */
export async function GET() {
  return meRoute((userId) => getDoctorInstantQueue(prisma, userId), { roles: ["DOCTOR"] });
}
