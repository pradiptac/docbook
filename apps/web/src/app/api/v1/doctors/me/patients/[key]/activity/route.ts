import { prisma } from "@docbook/database";
import { doctorActivity, setActivityTarget } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ key: string }> };
const roles = { roles: ["DOCTOR" as const] };

/** Your patient's last 7 days of activity when they share it, and the target you set. Null while the health tracker is off. */
export async function GET(_request: Request, context: Ctx) {
  const key = decodeURIComponent((await context.params).key);
  return meRoute(async (userId) => ({ activity: await doctorActivity(prisma, userId, key) }), roles);
}

/** Set an activity target for your patient: `{ steps?, active?, note? }` (steps a day, active minutes a week). Empty numbers remove it. */
export async function PUT(request: Request, context: Ctx) {
  const key = decodeURIComponent((await context.params).key);
  return meRoute(async (userId) => setActivityTarget(prisma, userId, key, await readJson(request)), roles);
}
