import { prisma } from "@docbook/database";
import { listPatientPrograms } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Health programmes your doctors set for you and your family, with progress. */
export async function GET() {
  return meRoute((userId) => listPatientPrograms(prisma, userId));
}
