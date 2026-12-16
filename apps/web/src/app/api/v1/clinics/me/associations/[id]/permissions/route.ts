import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  toAssociationDto,
  updateAssociationPermissions,
} from "@docbook/business-logic";
import { associationPermissionsSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Props = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Props) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const { id } = await params;

  const body = await request.json().catch(() => null);
  const parsed = associationPermissionsSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid permissions payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const association = await updateAssociationPermissions(
      prisma,
      authed.userId,
      id,
      parsed.data,
    );
    return Response.json(toAssociationDto(association), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
