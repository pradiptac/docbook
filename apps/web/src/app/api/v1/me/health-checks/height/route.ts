import { prisma } from "@docbook/database";
import { setHeight } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan G2: your height for the weight check: `{ heightCm: number | null }`. */
export async function PUT(request: Request) {
  return meRoute(
    async (userId) => setHeight(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
