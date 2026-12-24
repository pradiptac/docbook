import { prisma } from "@docbook/database";
import {
  answerCaregiverRequest,
  endCaregiverLink,
  setCaregiverDoseAlerts,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** The person being helped answers a request: `{ approve: boolean }`. */
export async function PUT(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute(
    (userId) =>
      answerCaregiverRequest(prisma, userId, id, body.approve === true),
    { roles: ["PATIENT"] },
  );
}

/** The helper turns missed-dose alerts on or off: `{ doseAlerts: boolean }`. */
export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute(
    (userId) =>
      setCaregiverDoseAlerts(prisma, userId, id, body.doseAlerts === true),
    { roles: ["PATIENT"] },
  );
}

/** Either side stops sharing. */
export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => endCaregiverLink(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}
