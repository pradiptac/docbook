import { prisma } from "@docbook/database";
import { createGoal, goalsView } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Health goals with this week's progress and streak. */
export async function GET() {
  return meRoute((userId) => goalsView(prisma, userId), { roles: ["PATIENT"] });
}

/** Set a goal: `{ kind: weight|bp|sugar|diary, target, target2?, current? }`. */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => createGoal(prisma, userId, body), {
    roles: ["PATIENT"],
    status: 201,
  });
}
