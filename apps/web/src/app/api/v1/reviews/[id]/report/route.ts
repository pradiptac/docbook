import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  reportReview,
  toClinicReviewDto,
  toReviewDto,
} from "@docbook/business-logic";
import { reportReviewSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const { id } = await ctx.params;
  const body = await request.json().catch(() => ({}));
  const parsed = reportReviewSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid report payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const result = await reportReview(
      prisma,
      authed.userId,
      id,
      parsed.data.kind,
      parsed.data.reason,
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
