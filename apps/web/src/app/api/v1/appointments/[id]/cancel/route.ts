import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { cancelVisit, toAppointmentDto } from "@docbook/business-logic";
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
    // Patients are held to the visit's change policy; doctor, clinic and admin
    // cancels always refund in full.
    const { appointment, refund, refundPercent, by } = await cancelVisit(prisma, authed.userId, id, {
      reason: parsed.data.reason,
      reasonCode: typeof (body as Record<string, unknown>).reasonCode === "string"
        ? ((body as Record<string, unknown>).reasonCode as string)
        : null,
    });
    return Response.json({ ...toAppointmentDto(appointment), refund, refundPercent, cancelledBy: by }, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
