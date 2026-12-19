import { prisma } from "@docbook/database";
import { listMyDoctors } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Saved doctors first, then recently seen ones. */
export async function GET() {
  return meRoute(async (userId) => ({ doctors: await listMyDoctors(prisma, userId, 12) }));
}
