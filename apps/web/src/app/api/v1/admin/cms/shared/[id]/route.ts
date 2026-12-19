import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { deleteSharedSection } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

/** Delete a shared block. Pages keep their own copy of the section. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  try {
    await deleteSharedSection(prisma, id);
    return new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
