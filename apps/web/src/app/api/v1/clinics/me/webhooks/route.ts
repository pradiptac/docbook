import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createClinicWebhookEndpoint,
  listClinicWebhookEndpoints,
} from "@docbook/business-logic";
import { createWebhookEndpointSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const endpoints = await listClinicWebhookEndpoints(prisma, authz.userId);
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
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const body = await request.json().catch(() => null);
  const parsed = createWebhookEndpointSchema.safeParse(body ?? {});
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
    const result = await createClinicWebhookEndpoint(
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
