import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  listDoctorAppointments,
  listDoctorDayQueue,
  toAppointmentDto,
  toQueueAppointmentDto,
} from "@docbook/business-logic";
import { dayQueueQuerySchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const url = new URL(request.url);
  const wantsQueue =
    url.searchParams.has("date") ||
    url.searchParams.get("view") === "queue";

  try {
    if (wantsQueue) {
      const parsed = dayQueueQuerySchema.safeParse({
        date: url.searchParams.get("date") ?? undefined,
        branchId: url.searchParams.get("branchId") ?? undefined,
        practiceLocationId:
          url.searchParams.get("practiceLocationId") ?? undefined,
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
      const rows = await listDoctorDayQueue(
        prisma,
        authed.userId,
        parsed.data,
      );
      return Response.json(
        { date: parsed.data.date, results: rows.map(toQueueAppointmentDto) },
        { headers: { "cache-control": "private, no-store" } },
      );
    }

    const rows = await listDoctorAppointments(prisma, authed.userId);
    return Response.json(rows.map(toAppointmentDto), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
