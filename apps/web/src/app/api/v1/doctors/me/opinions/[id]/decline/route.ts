import { prisma } from "@docbook/database";
import { declineOpinion } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Decline with a short reason; the patient is refunded in full. Body: `reason`. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute((userId) => declineOpinion(prisma, userId, id, body), {
    roles: ["DOCTOR"],
  });
}
