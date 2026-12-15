import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createDoctorReview,
  listReviewableAppointments,
  toReviewDto,
} from "@docbook/business-logic";
import { createReviewSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const rows = await listReviewableAppointments(prisma, authed.userId);
    return Response.json(
      {
        results: rows.map((a) => ({
          id: a.id,
          startsAt: a.startsAt.toISOString(),
          doctor: a.doctor,
        })),
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const body = await request.json().catch(() => null);
  const parsed = createReviewSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid review.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const row = await createDoctorReview(prisma, authed.userId, parsed.data);
    return Response.json(toReviewDto(row), {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
