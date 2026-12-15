import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { deleteSpeciality, updateSpeciality } from "@docbook/business-logic";
import { adminSpecialityUpdateSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = adminSpecialityUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid speciality payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const speciality = await updateSpeciality(
      prisma,
      id,
      parsed.data,
      authz.userId,
    );
    return Response.json(
      { speciality },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const { id } = await ctx.params;
  try {
    await deleteSpeciality(prisma, id, authz.userId);
    return new Response(null, {
      status: 204,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
