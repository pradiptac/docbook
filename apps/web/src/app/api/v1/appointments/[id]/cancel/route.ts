import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { cancelAppointment, toAppointmentDto } from "@docbook/business-logic";
import { cancelAppointmentSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Props = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Props) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const { id } = await params;

  const body = await request.json().catch(() => ({}));
  const parsed = cancelAppointmentSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid cancel payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const appointment = await cancelAppointment(
      prisma,
      authed.userId,
      id,
      parsed.data.reason,
    );
    return Response.json(toAppointmentDto(appointment), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
