import { prisma } from "@docbook/database";
import { createProcedurePlan, doctorProcedures } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan J1: your planned procedures (upcoming and the last 30 days) and the starting library. `?appointmentId=` narrows to one visit. */
export async function GET(request: Request) {
  const appointmentId = new URL(request.url).searchParams.get("appointmentId");
  return meRoute(
    (userId) => doctorProcedures(prisma, userId, { appointmentId }),
    { roles: ["DOCTOR"] },
  );
}

/** Plan a procedure from a visit: `{ appointmentId, templateKey, title, titleHi?, scheduledAt, place?, costMin?, costMax?, steps[], infoEn, infoHi?, send? }`. Drafts stay hidden from the patient until `send: true`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) =>
      createProcedurePlan(prisma, userId, await readJson(request)),
    { roles: ["DOCTOR"], status: 201 },
  );
}
