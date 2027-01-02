import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listAppErrors, siteStatus } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

/** Super Admin: whether each part of the site is running, the last 200 alerts, and the 500 newest kinds of error with their counts. */
export async function GET() {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const [status, errors] = await Promise.all([siteStatus(prisma), listAppErrors(prisma)]);
    return Response.json({ status, errors }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
