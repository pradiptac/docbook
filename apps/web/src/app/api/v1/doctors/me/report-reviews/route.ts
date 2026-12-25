import { prisma } from "@docbook/database";
import { doctorReportReviews } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Reports patients sent for a look: waiting (oldest first), then recently answered. */
export async function GET() {
  return meRoute((userId) => doctorReportReviews(prisma, userId), {
    roles: ["DOCTOR"],
  });
}
