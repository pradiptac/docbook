import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getAdminDoctor, updateAdminDoctor } from "@docbook/business-logic";
import { adminDoctorUpdateSchema } from "@docbook/validation";
import {
  jsonError,
  requireAuthedUser,
  requireSessionUser,
} from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await ctx.params;
  try {
    const doctor = await getAdminDoctor(prisma, id);
    return Response.json(
      { doctor },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = adminDoctorUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid doctor update.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const doctor = await updateAdminDoctor(
      prisma,
      id,
      parsed.data,
      authz.userId,
    );
    return Response.json(
      { doctor },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
