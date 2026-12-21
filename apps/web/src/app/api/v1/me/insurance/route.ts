import { prisma } from "@docbook/database";
import { createMyInsurance, listMyInsurance } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** The signed-in patient's policies. Only the last 4 digits are ever returned. */
export async function GET() {
  return meRoute(async (userId) => ({ results: await listMyInsurance(prisma, userId) }));
}

export async function POST(request: Request) {
  return meRoute(async (userId) => createMyInsurance(prisma, userId, await readJson(request)), {
    status: 201,
  });
}
