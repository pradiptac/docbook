import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { engagementReport } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

/** Plan I4: 8 weeks of patient engagement (tips, quiz, challenges, diary, doses, check-ups, weekly summaries) and top challenges and tips. */
export async function GET() {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    return Response.json(await engagementReport(prisma), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
