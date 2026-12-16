import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  listClinicDayQueue,
  toQueueAppointmentDto,
} from "@docbook/business-logic";
import { dayQueueQuerySchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authed = await requireAuthedUser([
    "CLINIC_OWNER",
    "CLINIC_STAFF",
    "SUPER_ADMIN",
  ]);
  if (authed instanceof Response) return authed;

  const url = new URL(request.url);
  const parsed = dayQueueQuerySchema.safeParse({
    date: url.searchParams.get("date") ?? undefined,
    branchId: url.searchParams.get("branchId") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid queue query.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const rows = await listClinicDayQueue(prisma, authed.userId, parsed.data);
    return Response.json(
      { date: parsed.data.date, results: rows.map(toQueueAppointmentDto) },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
