import { prisma } from "@docbook/database";
import {
  caringCheckin,
  checkInForParent,
  setCaringCheckin,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Plan M1: a caregiver sees the daily check-in of the person they help. */
export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(async (userId) => caringCheckin(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}

/** Plan M1: a caregiver who is with the person checks in for them: `{ status, feelings?, note? }`. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) =>
      checkInForParent(prisma, userId, id, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}

/** Plan M1: a caregiver turns the daily check-in on or off, or moves its time: `{ active?, dueMinute? }`. The person is told. */
export async function PUT(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) =>
      setCaringCheckin(prisma, userId, id, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
