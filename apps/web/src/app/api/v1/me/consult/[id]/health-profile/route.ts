import { prisma } from "@docbook/database";
import { saveHealthProfileFromConsult } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** The doctor updates the patient's allergies, sex, date of birth or pregnancy. */
export async function PUT(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) =>
      saveHealthProfileFromConsult(prisma, userId, id, await readJson(request)),
    { roles: ["DOCTOR", "SUPER_ADMIN"] },
  );
}
