import { prisma } from "@docbook/database";
import { frontDeskBoard } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Live front-desk board (polled every ~20 s). */
export async function GET() {
  return meRoute((userId) => frontDeskBoard(prisma, userId), { roles: ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"] });
}
