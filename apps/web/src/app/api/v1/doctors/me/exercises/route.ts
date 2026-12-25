import { prisma } from "@docbook/database";
import { createExercisePlan, doctorExercises } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan L1: your home exercise plans (active ones and those ended in the last 30 days) with progress and pain alerts, plus the exercise library and templates. `?appointmentId=` narrows to one visit. */
export async function GET(request: Request) {
  const appointmentId = new URL(request.url).searchParams.get("appointmentId");
  return meRoute(
    (userId) => doctorExercises(prisma, userId, { appointmentId }),
    { roles: ["DOCTOR"] },
  );
}

/** Set home exercises from a visit: `{ appointmentId, templateKey, title, titleHi?, startsOn, weeks, daysPerWeek, items[{ key, reps, sets, holdSec, perDay, note? }], note?, noteHi?, send? }`. Drafts stay hidden from the patient until `send: true`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) =>
      createExercisePlan(prisma, userId, await readJson(request)),
    { roles: ["DOCTOR"], status: 201 },
  );
}
