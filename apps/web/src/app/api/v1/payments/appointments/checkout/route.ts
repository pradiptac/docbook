import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createAppointmentCheckout,
  toPaymentDto,
} from "@docbook/business-logic";
import { appointmentCheckoutSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = appointmentCheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? "Invalid appointment checkout payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const result = await createAppointmentCheckout(
      prisma,
      authed.userId,
      parsed.data,
    );
    return Response.json(
      { payment: toPaymentDto(result.payment), order: result.order },
      { status: 201, headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
