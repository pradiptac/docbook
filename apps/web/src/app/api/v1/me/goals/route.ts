import { prisma } from "@docbook/database";
import { createGoal, goalsView } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Health goals with this week's progress and streak. `?activity=1` adds steps and active-minutes goals. */
export async function GET(request: Request) {
  const activity = new URL(request.url).searchParams.get("activity") === "1";
  return meRoute((userId) => goalsView(prisma, userId, new Date(), { activity }), { roles: ["PATIENT"] });
}

/** Set a goal: `{ kind: weight|bp|sugar|diary|steps|active, target, target2?, current? }`. */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => createGoal(prisma, userId, body), {
    roles: ["PATIENT"],
    status: 201,
  });
}
