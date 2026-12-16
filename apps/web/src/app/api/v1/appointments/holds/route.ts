import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { createHold, toAppointmentDto } from "@docbook/business-logic";
import { createHoldSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = createHoldSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid hold payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const appointment = await createHold(prisma, authed.userId, parsed.data);
    return Response.json(toAppointmentDto(appointment), {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
