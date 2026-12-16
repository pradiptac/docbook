import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { addUserRole, removeUserRole } from "@docbook/business-logic";
import { adminUserRoleSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = adminUserRoleSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid role payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const user = await addUserRole(
      prisma,
      id,
      parsed.data.role,
      authz.userId,
    );
    return Response.json(
      { user },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = adminUserRoleSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid role payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const user = await removeUserRole(
      prisma,
      id,
      parsed.data.role,
      authz.userId,
    );
    return Response.json(
      { user },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
