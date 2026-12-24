import { prisma } from "@docbook/database";
import { familyHealthScore } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Family health score: per person, a 0 to 100 score for how up to date their care is, with the checks behind it. */
export async function GET() {
  return meRoute((userId) =>
    familyHealthScore(prisma, userId).then((people) => ({ people })),
  );
}
