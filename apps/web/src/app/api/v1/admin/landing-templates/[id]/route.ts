import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { updateLandingTemplate } from "@docbook/business-logic";
import { updateLandingTemplateSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = updateLandingTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid template update.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const template = await updateLandingTemplate(
      prisma,
      id,
      parsed.data,
      authz.userId,
    );
    return Response.json(
      { template },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
