import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { runEngagementSweep } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

/** Manual / cron trigger for the engagement sweep: reminders + follow-up nudges. */
export async function POST() {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const result = await runEngagementSweep(prisma);
    return Response.json(result, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
