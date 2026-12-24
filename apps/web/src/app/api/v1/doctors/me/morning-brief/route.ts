import { prisma } from "@docbook/database";
import { doctorMorningBrief, setMorningBrief } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Today at a glance: visits, who needs a look first, and what is waiting. */
export async function GET() {
  return meRoute((userId) => doctorMorningBrief(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/** Turn the 7 am notice on or off: `{ enabled: boolean }`. */
export async function PATCH(request: Request) {
  const body = await readJson(request);
  return meRoute(
    (userId) => setMorningBrief(prisma, userId, body.enabled === true),
    { roles: ["DOCTOR"] },
  );
}
