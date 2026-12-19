import { prisma } from "@docbook/database";
import { getReferralSummary } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Refer and earn: my invite code, credit wallet and ledger, and friends invited. */
export async function GET() {
  return meRoute((userId) => getReferralSummary(prisma, userId));
}
