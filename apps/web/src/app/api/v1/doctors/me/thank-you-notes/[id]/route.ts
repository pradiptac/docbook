import { prisma } from "@docbook/database";
import { setThankYouHidden } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Take one note off your public profile, or put it back: `{ hidden: boolean }`. */
export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute(
    (userId) => setThankYouHidden(prisma, userId, id, body.hidden === true),
    { roles: ["DOCTOR"] },
  );
}
