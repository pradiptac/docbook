import { prisma } from "@docbook/database";
import { logExerciseDay } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan L1: today's exercise log: tick an exercise `{ itemId, done }`, and/or `{ pain: 0-10, hurt, hurtItem, note }`. High or rising pain, or an exercise that hurt, alerts the doctor once a day. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      logExerciseDay(prisma, userId, id, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
