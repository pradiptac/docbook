import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { updateAdminPlan } from "@docbook/business-logic";
import { adminPlanUpdateSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = adminPlanUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid plan payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const plan = await updateAdminPlan(prisma, id, parsed.data, authz.userId);
    return Response.json(
      { plan },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
