import { prisma } from "@docbook/database";
import { rotateEmergencyLink } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Make a new QR link; the old one stops working: `{ familyMemberId? }`. */
export async function POST(request: Request) {
  const body = await readJson(request);
  const member =
    typeof body.familyMemberId === "string" && body.familyMemberId
      ? body.familyMemberId
      : null;
  return meRoute((userId) => rotateEmergencyLink(prisma, userId, member), {
    roles: ["PATIENT"],
  });
}
