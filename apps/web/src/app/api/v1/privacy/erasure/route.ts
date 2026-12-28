import { prisma } from "@docbook/database";
import { requestDataErasure } from "@docbook/business-logic";
import { assertInPerson } from "@/lib/in-person";
import { meRoute } from "@/lib/me-route";

/** Ask to erase my data. A Super Admin looks at it; nothing is erased by itself. */
export async function POST() {
  return meRoute(
    async (userId, _roles, impersonated) => {
      assertInPerson(impersonated);
      return requestDataErasure(prisma, userId);
    },
    { status: 201 },
  );
}
