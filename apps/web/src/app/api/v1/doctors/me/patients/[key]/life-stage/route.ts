import { prisma } from "@docbook/database";
import { doctorCycle, doctorPregnancy } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ key: string }> };

/**
 * `{ pregnancy, cycle }` for a patient you have seen: the active pregnancy the
 * family follows, and her cycle summary only if she chose to share it. Either
 * can be `null`.
 */
export async function GET(_request: Request, context: Ctx) {
  const { key: raw } = await context.params;
  const key = decodeURIComponent(raw);
  return meRoute(
    async (userId) => ({
      pregnancy: await doctorPregnancy(prisma, userId, key),
      cycle: await doctorCycle(prisma, userId, key),
    }),
    { roles: ["DOCTOR"] },
  );
}
