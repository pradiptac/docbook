import { prisma } from "@docbook/database";
import { getOpinionSettings, setOpinionFee } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Your written second-opinion price (null = not offered) and the platform's terms. */
export async function GET() {
  return meRoute((userId) => getOpinionSettings(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/** Body: `feePaise` (₹100 to ₹20,000 in paise), or null to stop offering it. */
export async function PUT(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => setOpinionFee(prisma, userId, body), {
    roles: ["DOCTOR"],
  });
}
