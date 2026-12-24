import { prisma } from "@docbook/database";
import { sendThankYou, thankYouForVisit } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Your thank-you note for this visit, if you sent one. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) => ({ note: await thankYouForVisit(prisma, userId, id) }),
    { roles: ["PATIENT"] },
  );
}

/** Thank the doctor once for a completed visit: `{ body, publicOk?, showName? }`. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute(
    (userId) =>
      sendThankYou(prisma, userId, id, {
        body: body.body,
        publicOk: body.publicOk,
        showName: body.showName,
      }),
    { roles: ["PATIENT"], status: 201 },
  );
}
