import { prisma } from "@docbook/database";
import { confirmCaregiverLink } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Enter the code the person read out: `{ phone, code }`. */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => confirmCaregiverLink(prisma, userId, body), {
    roles: ["PATIENT"],
  });
}
