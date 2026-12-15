import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createSandboxTenant,
  listSandboxTenants,
} from "@docbook/business-logic";
import { createSandboxTenantSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const tenants = await listSandboxTenants(prisma);
    return Response.json(
      { tenants },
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

  const body = await request.json().catch(() => ({}));
  const parsed = createSandboxTenantSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid sandbox tenant payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const tenant = await createSandboxTenant(
      prisma,
      authz.userId,
      parsed.data,
    );
    return Response.json(
      { tenant },
      { status: 201, headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
