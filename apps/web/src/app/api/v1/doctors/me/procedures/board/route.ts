import { prisma } from "@docbook/database";
import { doctorProcedureBoard } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan J3: upcoming procedures for the calendar (today onwards, 60 days) and outcome numbers for the last 90 days. */
export async function GET() {
  return meRoute((userId) => doctorProcedureBoard(prisma, userId), {
    roles: ["DOCTOR"],
  });
}
