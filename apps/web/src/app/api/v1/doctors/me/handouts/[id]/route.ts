import { prisma } from "@docbook/database";
import { deleteHandout, updateHandout } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Replace a leaflet you wrote (same body as POST). Leaflets already given keep their old text. */
export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  const b = await readJson(request);
  return meRoute((userId) => updateHandout(prisma, userId, id, b), {
    roles: ["DOCTOR"],
  });
}

export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => deleteHandout(prisma, userId, id), {
    roles: ["DOCTOR"],
  });
}
