import { prisma } from "@docbook/database";
import { createLabBooking, listMyLabBookings } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** The signed-in patient's lab test orders, newest first. */
export async function GET() {
  return meRoute((userId) => listMyLabBookings(prisma, userId));
}

/** Order lab tests from one lab (pay first): `{ testIds, mode, slotStart, idempotencyKey, addressLine?, pincode?, couponCode?, useCredit? }`. Pay at /pay/{checkout.payment.id}. */
export async function POST(request: Request) {
  return meRoute(async (userId) => createLabBooking(prisma, userId, await readJson(request)), { status: 201 });
}
