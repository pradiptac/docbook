import { prisma } from "@docbook/database";
import { listDoctorThreads } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Doctor: visit threads with unread counts. */
export async function GET() {
  return meRoute((userId) => listDoctorThreads(prisma, userId), { roles: ["DOCTOR", "SUPER_ADMIN"] });
}
