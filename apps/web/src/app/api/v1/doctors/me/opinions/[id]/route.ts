import { prisma } from "@docbook/database";
import { getDoctorOpinion } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** One request: the question and the reports the patient shared. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => getDoctorOpinion(prisma, userId, id), {
    roles: ["DOCTOR"],
  });
}
