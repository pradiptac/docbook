import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  moderateReview,
  toClinicReviewDto,
  toReviewDto,
} from "@docbook/business-logic";
import { moderateReviewSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = moderateReviewSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid moderation payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const result = await moderateReview(
      prisma,
      authed.userId,
      id,
      parsed.data,
    );
    const dto =
      result.kind === "clinic"
        ? toClinicReviewDto(result.row)
        : toReviewDto(result.row);
    return Response.json(dto, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
