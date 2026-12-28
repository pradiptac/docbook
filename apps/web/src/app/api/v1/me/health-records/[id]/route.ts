import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { deleteHealthRecord, readHealthRecordFile, updateHealthRecord } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** The file itself, for the owner or a doctor the record is shared with. */
export async function GET(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  const { id } = await context.params;
  try {
    const file = await readHealthRecordFile(prisma, authz.userId, id, { impersonated: authz.impersonated });
    const ext = file.contentType.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
    const name = `${file.title.replace(/[^\w.-]+/g, "_").slice(0, 60) || "record"}.${ext}`;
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

export async function PATCH(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(async (userId) => {
    const b = await readJson(request);
    return updateHealthRecord(prisma, userId, id, {
      title: typeof b.title === "string" ? b.title : undefined,
      kind: typeof b.kind === "string" ? b.kind : undefined,
      sharedWithDoctors: typeof b.sharedWithDoctors === "boolean" ? b.sharedWithDoctors : undefined,
    });
  });
}

export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => deleteHealthRecord(prisma, userId, id));
}
