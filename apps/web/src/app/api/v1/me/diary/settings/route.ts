import { prisma } from "@docbook/database";
import { setDiaryShared } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Share a summary of the diary with doctors you visit: `{ shared }`. */
export async function PUT(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => setDiaryShared(prisma, userId, body.shared), {
    roles: ["PATIENT"],
  });
}
