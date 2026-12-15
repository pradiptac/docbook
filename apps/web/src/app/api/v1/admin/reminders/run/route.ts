import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { sendDueAppointmentReminders } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

/** Manual / cron trigger for appointment SMS reminders (D-052). */
export async function POST() {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const result = await sendDueAppointmentReminders(prisma);
    return Response.json(result, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
