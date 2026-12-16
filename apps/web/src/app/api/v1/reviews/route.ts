import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createReviewForTarget,
  listReviewableAppointments,
  toClinicReviewDto,
  toReviewDto,
} from "@docbook/business-logic";
import { createReviewTargetSchema } from "@docbook/validation";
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
          clinic: a.clinicBranch?.clinic ?? null,
          canReviewDoctor: !a.review,
          canReviewClinic: Boolean(a.clinicBranch && !a.clinicReview),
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
  const parsed = createReviewTargetSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid review payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const created = await createReviewForTarget(
      prisma,
      authed.userId,
      parsed.data,
    );
    const dto =
      created.kind === "clinic"
        ? toClinicReviewDto(created.row)
        : toReviewDto(created.row);
    return Response.json(dto, {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
