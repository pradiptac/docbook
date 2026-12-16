import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  toQueueAppointmentDto,
  transitionQueueAppointment,
} from "@docbook/business-logic";
import { queueTransitionSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = queueTransitionSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid queue action.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const row = await transitionQueueAppointment(
      prisma,
      authed.userId,
      id,
      parsed.data.action,
    );
    return Response.json(toQueueAppointmentDto(row), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
