import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { adjustInventoryQuantity } from "@docbook/business-logic";
import { adjustInventorySchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await context.params;

  const body = await request.json().catch(() => null);
  const parsed = adjustInventorySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid inventory adjustment.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const item = await adjustInventoryQuantity(
      prisma,
      authz.userId,
      id,
      parsed.data.delta,
      parsed.data.reason,
    );
    return Response.json(item, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
