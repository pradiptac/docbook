import { prisma } from "@docbook/database";
import { countNoteTemplateUse } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Count a use, so your most used templates come first. */
export async function POST(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => countNoteTemplateUse(prisma, userId, id), {
    roles: ["DOCTOR"],
  });
}
