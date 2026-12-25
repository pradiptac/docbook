import { prisma } from "@docbook/database";
import { markReportReviewsSeen } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Mark the doctors' answers as read. */
export async function POST() {
  return meRoute((userId) => markReportReviewsSeen(prisma, userId));
}
