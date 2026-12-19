import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { readConsultAttachment } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string; messageId: string }> };

/** The attachment file, for the consult's patient, its doctor or a Super Admin. */
export async function GET(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  const { id, messageId } = await context.params;
  try {
    const file = await readConsultAttachment(prisma, authz.userId, id, messageId);
    const name = file.fileName.replace(/[^\w.-]+/g, "_").slice(0, 80) || "attachment";
    return new Response(new Uint8Array(file.body), {
      headers: {
        "content-type": file.contentType,
        "content-disposition": `inline; filename="${name}"`,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
