import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { readVisitPhoto } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string; messageId: string }> };

/** The photo, for the visit's patient or doctor only. */
export async function GET(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  const { id, messageId } = await context.params;
  try {
    const file = await readVisitPhoto(prisma, authz.userId, id, messageId);
    return new Response(new Uint8Array(file.body), {
      headers: {
        "content-type": file.contentType,
        "content-disposition": `inline; filename="photo-${messageId.slice(-6)}.${file.contentType.split("/")[1]?.replace("jpeg", "jpg") ?? "img"}"`,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
