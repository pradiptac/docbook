import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createAdminWebhookEndpoint,
  listAdminWebhookEndpoints,
} from "@docbook/business-logic";
import { adminCreateWebhookEndpointSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const url = new URL(request.url);
    const endpoints = await listAdminWebhookEndpoints(prisma, {
      clinicId: url.searchParams.get("clinicId") ?? undefined,
      doctorProfileId: url.searchParams.get("doctorProfileId") ?? undefined,
    });
    return Response.json(
      { endpoints },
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
  const parsed = adminCreateWebhookEndpointSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid webhook endpoint payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const result = await createAdminWebhookEndpoint(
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
