import { prisma } from "@docbook/database";
import { listChildren } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Your children (under 18 with a date of birth) and who still needs one. */
export async function GET() {
  return meRoute((userId) => listChildren(prisma, userId));
}
