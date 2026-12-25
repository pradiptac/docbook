import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { readCheckinPhoto } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

/** Plan J2: a recovery check-in photo, for the patient or the doctor who planned the procedure. */
export async function GET(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  const { id } = await context.params;
  try {
    const file = await readCheckinPhoto(prisma, authz.userId, id);
    return new Response(new Uint8Array(file.body), {
      headers: {
        "content-type": file.contentType,
        "content-disposition": `inline; filename="recovery-${id.slice(-6)}.${file.contentType.split("/")[1]?.replace("jpeg", "jpg") ?? "img"}"`,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
