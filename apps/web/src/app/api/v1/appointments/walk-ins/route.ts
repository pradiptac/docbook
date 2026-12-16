import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createWalkIn,
  toQueueAppointmentDto,
} from "@docbook/business-logic";
import { createWalkInSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = createWalkInSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid walk-in payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const row = await createWalkIn(prisma, authed.userId, parsed.data);
    return Response.json(toQueueAppointmentDto(row), {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
