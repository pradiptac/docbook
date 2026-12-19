import { prisma } from "@docbook/database";
import { callNextToken } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Call the next token for a doctor: `{ doctorProfileId }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => callNextToken(prisma, userId, String((await readJson(request)).doctorProfileId ?? "")),
    { roles: ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"] },
  );
}
