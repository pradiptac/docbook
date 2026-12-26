import { prisma } from "@docbook/database";
import { logDietDay } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan L2: today's diet log: tick a meal `{ mealId, done }`, and/or `{ plate: ["veg", "protein", "grain", "curd", "fruit"], water: 0-30, avoided: true | false | null, weightKg, note }`. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) => logDietDay(prisma, userId, id, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
