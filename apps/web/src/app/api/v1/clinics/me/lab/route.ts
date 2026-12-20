import { prisma } from "@docbook/database";
import { getLabPortal } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Lab staff: the lab's tests, collection windows and settings. */
export async function GET() {
  return meRoute((userId) => getLabPortal(prisma, userId));
}
