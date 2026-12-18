import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  endDoctorAssociation,
  updateDoctorAssociation,
} from "@docbook/business-logic";
import { adminAssociationUpdateSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string; associationId: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id, associationId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = adminAssociationUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid association update.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const association = await updateDoctorAssociation(
      prisma,
      id,
      associationId,
      parsed.data,
      authz.userId,
    );
    return Response.json(
      { association },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id, associationId } = await ctx.params;
  try {
    const association = await endDoctorAssociation(
      prisma,
      id,
      associationId,
      authz.userId,
    );
    return Response.json(
      { association },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
