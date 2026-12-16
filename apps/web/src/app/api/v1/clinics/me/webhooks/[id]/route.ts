import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  deleteClinicWebhookEndpoint,
  updateClinicWebhookEndpoint,
} from "@docbook/business-logic";
import { updateWebhookEndpointSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateWebhookEndpointSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid webhook update.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const endpoint = await updateClinicWebhookEndpoint(
      prisma,
      authz.userId,
      id,
      parsed.data,
    );
    return Response.json(
      { endpoint },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await context.params;
  try {
    await deleteClinicWebhookEndpoint(prisma, authz.userId, id);
    return Response.json(
      { ok: true },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
