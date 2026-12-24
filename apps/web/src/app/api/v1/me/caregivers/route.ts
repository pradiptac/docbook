import { prisma } from "@docbook/database";
import {
  listCaregiverLinks,
  requestCaregiverLink,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** People who help with my care, and people I help. */
export async function GET() {
  return meRoute((userId) => listCaregiverLinks(prisma, userId), {
    roles: ["PATIENT"],
  });
}

/** Ask to help someone: `{ phone, relation }`. They get a code by SMS and a notice in the app. */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => requestCaregiverLink(prisma, userId, body), {
    roles: ["PATIENT"],
  });
}
