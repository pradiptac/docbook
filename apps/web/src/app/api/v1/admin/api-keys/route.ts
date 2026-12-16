import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createAdminApiKey,
  listAdminApiKeys,
} from "@docbook/business-logic";
import { adminCreateApiKeySchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const url = new URL(request.url);
    const clinicId = url.searchParams.get("clinicId") ?? undefined;
    const doctorProfileId =
      url.searchParams.get("doctorProfileId") ?? undefined;
    const apiKeys = await listAdminApiKeys(prisma, {
      clinicId,
      doctorProfileId,
    });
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
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = adminCreateApiKeySchema.safeParse(body ?? {});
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
    const result = await createAdminApiKey(prisma, authz.userId, parsed.data);
    return Response.json(result, {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
