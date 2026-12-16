import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { testDoctorWebhookEndpoint } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await context.params;
  try {
    const result = await testDoctorWebhookEndpoint(prisma, authz.userId, id);
    return Response.json(result, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
