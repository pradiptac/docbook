import { prisma } from "@docbook/database";
import { caringFalls, updateCaringFalls } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Plan M2: a caregiver sees the falls, home safety checklist and fall-risk check of the person they help. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(async (userId) => caringFalls(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}

/** Plan M2: a caregiver notes a fall, fills in the home safety checklist or takes the fall-risk check with the person. Same body as `/api/v1/me/falls`. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) =>
      updateCaringFalls(prisma, userId, id, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
