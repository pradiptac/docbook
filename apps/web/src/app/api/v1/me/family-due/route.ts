import { prisma } from "@docbook/database";
import { familyDue } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** What's due for each person in the family: readings, vaccines, low medicines, today's doses. */
export async function GET() {
  return meRoute((userId) => familyDue(prisma, userId));
}
