import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listPageRevisions } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { slug } = await context.params;
  try {
    const revisions = await listPageRevisions(prisma, slug);
    return Response.json({ revisions }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
