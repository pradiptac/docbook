import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { updateCmsLeadStatus } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

/** Move an enquiry to new / contacted / closed. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    const lead = await updateCmsLeadStatus(prisma, {
      id,
      status: typeof body?.status === "string" ? body.status : "",
      actorId: authz.userId,
    });
    return Response.json({ lead }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
