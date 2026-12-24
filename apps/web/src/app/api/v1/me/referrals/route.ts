import { prisma } from "@docbook/database";
import { listPatientReferrals } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Referrals your doctors made for you and your family, with booking status. */
export async function GET() {
  return meRoute((userId) => listPatientReferrals(prisma, userId));
}
