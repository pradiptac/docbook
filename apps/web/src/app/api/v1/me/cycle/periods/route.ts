import { prisma } from "@docbook/database";
import { logPeriod } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** `{ startOn, endOn?, flow?, symptoms?: string[], note? }` */
export async function POST(request: Request) {
  const b = await readJson(request);
  return meRoute((userId) => logPeriod(prisma, userId, b), { status: 201 });
}
