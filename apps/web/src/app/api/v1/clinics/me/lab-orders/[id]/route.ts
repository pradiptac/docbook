import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { updateLabOrderStatus } from "@docbook/business-logic";
import { updateLabOrderStatusSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await context.params;

  const body = await request.json().catch(() => null);
  const parsed = updateLabOrderStatusSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid lab order status.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const order = await updateLabOrderStatus(
      prisma,
      authz.userId,
      id,
      parsed.data.status,
    );
    return Response.json(order, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
