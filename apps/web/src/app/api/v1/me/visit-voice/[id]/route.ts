import { prisma } from "@docbook/database";
import { patientVisitVoice } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Plan G3: the doctor's voice message on this visit (`voice: null` when there is none); the audio is at `/api/v1/visits/{id}/voice`. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) => ({ voice: await patientVisitVoice(prisma, userId, id) }),
    { roles: ["PATIENT"] },
  );
}
