import { prisma } from "@docbook/database";
import { markVoiceHeard } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Plan G3: the patient played the doctor's voice message (the doctor sees "heard"). */
export async function POST(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => markVoiceHeard(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}
