import { prisma } from "@docbook/database";
import { quoteOffers } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/**
 * Checkout preview: what a coupon code and referral credit take off an
 * appointment or instant consult, with GST on the amount paid. Reserves nothing.
 */
export async function POST(request: Request) {
  return meRoute(async (userId) => quoteOffers(prisma, userId, await readJson(request)));
}
