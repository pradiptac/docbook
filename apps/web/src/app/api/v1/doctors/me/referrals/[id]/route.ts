import { prisma } from "@docbook/database";
import { cancelReferral, respondReferral } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Reply to a referral you received: `{ action: "accept" | "decline", note? }` (a note is required to decline). */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute((userId) => respondReferral(prisma, userId, id, body), {
    roles: ["DOCTOR"],
  });
}

/** Withdraw a referral you sent that hasn't been booked. */
export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => cancelReferral(prisma, userId, id), {
    roles: ["DOCTOR"],
  });
}
