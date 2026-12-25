import { prisma } from "@docbook/database";
import {
  doctorAddGrowthMeasurement,
  doctorChildHealth,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ key: string }> };

/** `{ child }`: a child patient's growth chart, milestones and vaccines, or `null` for adults. */
export async function GET(_request: Request, context: Ctx) {
  const { key } = await context.params;
  return meRoute(
    async (userId) => ({
      child: await doctorChildHealth(prisma, userId, decodeURIComponent(key)),
    }),
    { roles: ["DOCTOR"] },
  );
}

/** Record a measurement taken at the visit. Same body as the parent's form. */
export async function POST(request: Request, context: Ctx) {
  const { key } = await context.params;
  const b = await readJson(request);
  return meRoute(
    (userId) =>
      doctorAddGrowthMeasurement(prisma, userId, decodeURIComponent(key), b),
    {
      roles: ["DOCTOR"],
      status: 201,
    },
  );
}
