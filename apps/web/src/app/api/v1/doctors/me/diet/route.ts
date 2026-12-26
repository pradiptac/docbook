import { prisma } from "@docbook/database";
import { createDietPlan, doctorDiets } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan L2: your diet plans (active ones and those ended in the last 30 days) with how well they are followed, plus meal times, food tips and templates. `?appointmentId=` narrows to one visit. */
export async function GET(request: Request) {
  const appointmentId = new URL(request.url).searchParams.get("appointmentId");
  return meRoute((userId) => doctorDiets(prisma, userId, { appointmentId }), {
    roles: ["DOCTOR"],
  });
}

/** Set a diet plan from a visit: `{ appointmentId, templateKey, title, titleHi?, foodType, startsOn, weeks, waterGlasses, meals[{ slot, time, text, textHi? }], avoid[], enjoy[], note?, noteHi?, send? }`. Drafts stay hidden from the patient until `send: true`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => createDietPlan(prisma, userId, await readJson(request)),
    { roles: ["DOCTOR"], status: 201 },
  );
}
