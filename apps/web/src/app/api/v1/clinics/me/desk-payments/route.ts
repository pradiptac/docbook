import { prisma } from "@docbook/database";
import { recordDeskPayment } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Record money taken at the desk today. Body: `appointmentId` or `label`, `amountPaise`, `method` (CASH, UPI, CARD). */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => recordDeskPayment(prisma, userId, body), {
    roles: ["CLINIC_OWNER", "CLINIC_STAFF"],
    status: 201,
  });
}
