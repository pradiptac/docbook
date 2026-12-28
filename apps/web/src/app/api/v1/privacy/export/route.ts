import { prisma } from "@docbook/database";
import { requestDataExport } from "@docbook/business-logic";
import { assertInPerson } from "@/lib/in-person";
import { meRoute } from "@/lib/me-route";

/** Ask for a copy of my data. An open request is returned, not repeated. */
export async function POST() {
  return meRoute(
    async (userId, _roles, impersonated) => {
      assertInPerson(impersonated);
      return requestDataExport(prisma, userId);
    },
    { status: 201 },
  );
}
