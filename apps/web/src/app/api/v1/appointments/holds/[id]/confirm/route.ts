import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { confirmHold, toAppointmentDto } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Props = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Props) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const { id } = await params;

  try {
    const appointment = await confirmHold(prisma, authed.userId, id);
    return Response.json(toAppointmentDto(appointment), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
