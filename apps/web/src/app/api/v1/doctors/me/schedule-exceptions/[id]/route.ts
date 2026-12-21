import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { deleteScheduleException } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";
import { logAssistantAction, requireActingDoctorApi } from "@/lib/acting-doctor";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireActingDoctorApi("schedule");
  if (authz instanceof Response) return authz;
  const { id } = await context.params;

  try {
    const result = await deleteScheduleException(prisma, authz.acting.doctorUserId, id);
    await logAssistantAction(authz.actorUserId, authz.acting, "schedule_exception_deleted", { type: "schedule_exception", id });
    return Response.json(result, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
