import { prisma } from "@docbook/database";
import { endInstantConsult } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Doctor ends the consult: `{ summary, advice?, items? }`. Items become the e-prescription. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(async (userId) => endInstantConsult(prisma, userId, id, await readJson(request)), {
    roles: ["DOCTOR"],
  });
}
