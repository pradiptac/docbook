import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { visitCalendarFile } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

/** "Add to calendar": an .ics file for an upcoming visit (opens in the phone's calendar). */
export async function GET(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  const { id } = await context.params;
  try {
    const file = await visitCalendarFile(prisma, authz.userId, id);
    return new Response(file.ics, {
      headers: {
        "content-type": "text/calendar; charset=utf-8",
        "content-disposition": `attachment; filename="${file.fileName}"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
