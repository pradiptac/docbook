import { prisma } from "@docbook/database";
import { saveLabTest } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Lab staff: add a test or package. */
export async function POST(request: Request) {
  return meRoute(async (userId) => saveLabTest(prisma, userId, null, await readJson(request)), { status: 201 });
}
