import { prisma } from "@docbook/database";
import { practiceWeek } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Your last 7 days against the 7 before, what needs you, and what's booked ahead. */
export async function GET() {
  return meRoute((userId) => practiceWeek(prisma, userId), {
    roles: ["DOCTOR"],
  });
}
