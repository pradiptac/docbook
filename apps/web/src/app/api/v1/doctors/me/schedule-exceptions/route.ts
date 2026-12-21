import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  listScheduleExceptions,
  upsertScheduleException,
} from "@docbook/business-logic";
import { upsertScheduleExceptionSchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";
import { logAssistantAction, requireActingDoctorApi } from "@/lib/acting-doctor";

export async function GET() {
  await connection();
  const authz = await requireActingDoctorApi("schedule");
  if (authz instanceof Response) return authz;

  try {
    const exceptions = await listScheduleExceptions(prisma, authz.acting.doctorUserId);
    return Response.json(
      { exceptions },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authz = await requireActingDoctorApi("schedule");
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = upsertScheduleExceptionSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid schedule exception.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const exception = await upsertScheduleException(
      prisma,
      authz.acting.doctorUserId,
      parsed.data,
    );
    await logAssistantAction(authz.actorUserId, authz.acting, "schedule_exception_saved", { type: "schedule_exception", id: exception.id });
    return Response.json(exception, {
      status: parsed.data.id ? 200 : 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
