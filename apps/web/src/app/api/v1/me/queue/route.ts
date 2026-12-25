import { prisma } from "@docbook/database";
import { patientLiveQueue } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan G1: the account's visits today (self and family), each with its live place in the doctor's queue. */
export async function GET() {
  return meRoute((userId) => patientLiveQueue(prisma, userId));
}
