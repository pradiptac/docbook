import { prisma } from "@docbook/database";
import { addActivitySession } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Add a workout: `{ date, kind, minutes, effort: 1|2|3, member? }`. */
export async function POST(request: Request) {
  return meRoute(async (userId) => addActivitySession(prisma, userId, await readJson(request)), { roles: ["PATIENT"], status: 201 });
}
