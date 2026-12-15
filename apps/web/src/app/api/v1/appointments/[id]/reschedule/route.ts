import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  rescheduleAppointment,
  toAppointmentDto,
} from "@docbook/business-logic";
import { rescheduleAppointmentSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Props = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Props) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const { id } = await params;

  const body = await request.json().catch(() => null);
  const parsed = rescheduleAppointmentSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid reschedule payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const appointment = await rescheduleAppointment(
      prisma,
      authed.userId,
      id,
      parsed.data,
    );
    return Response.json(toAppointmentDto(appointment), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
