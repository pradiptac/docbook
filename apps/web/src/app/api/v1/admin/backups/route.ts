import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { backupOverview } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

/** Super Admin: whether backups are up to date, the last test restore, and the last 500 runs. Backups are made and restored on the server only. */
export async function GET() {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    return Response.json(await backupOverview(prisma), { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
