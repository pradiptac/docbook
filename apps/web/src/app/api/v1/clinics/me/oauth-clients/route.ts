import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createClinicOauthClient,
  listClinicOauthClients,
} from "@docbook/business-logic";
import { createOauthClientSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const clients = await listClinicOauthClients(prisma, authz.userId);
    return Response.json(
      { clients },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = createOauthClientSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid OAuth client payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const result = await createClinicOauthClient(
      prisma,
      authz.userId,
      parsed.data,
    );
    return Response.json(result, {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
