import { prisma } from "@docbook/database";
import { patientProgress } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ key: string }> };

/** How one of your patients is doing over time: readings, medicines, feeling, diary. */
export async function GET(_request: Request, context: Ctx) {
  const { key } = await context.params;
  return meRoute(
    (userId) => patientProgress(prisma, userId, decodeURIComponent(key)),
    { roles: ["DOCTOR"] },
  );
}
