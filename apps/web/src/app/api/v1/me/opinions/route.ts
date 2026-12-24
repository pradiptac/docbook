import { prisma } from "@docbook/database";
import { askSecondOpinion, listMyOpinions } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Your written second-opinion questions, newest first. */
export async function GET() {
  return meRoute((userId) =>
    listMyOpinions(prisma, userId).then((items) => ({ items })),
  );
}

/**
 * Ask a doctor for a written second opinion. Body: `doctorProfileId`, `question`,
 * `recordIds` (your reports), optional `familyMemberId`, `idempotencyKey`.
 * Returns `paymentId`; pay at `/pay/{paymentId}`.
 */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => askSecondOpinion(prisma, userId, body), {
    status: 201,
  });
}
