import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createDoctorApiKey,
  listDoctorApiKeys,
} from "@docbook/business-logic";
import { createApiKeySchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const apiKeys = await listDoctorApiKeys(prisma, authz.userId);
    return Response.json(
      { apiKeys },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = createApiKeySchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid API key payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const result = await createDoctorApiKey(prisma, authz.userId, parsed.data);
    return Response.json(result, {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
