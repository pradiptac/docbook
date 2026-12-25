import { prisma } from "@docbook/database";
import {
  readSimpleModeBody,
  setSimpleModeForParent,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Plan H1: a caregiver switches Simple mode for the person they help. `{ on: boolean }` */
export async function PUT(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) =>
      setSimpleModeForParent(
        prisma,
        userId,
        id,
        readSimpleModeBody(await readJson(request)),
      ),
    { roles: ["PATIENT"] },
  );
}
