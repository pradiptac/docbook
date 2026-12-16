import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getObjectStore, requireOwnedClinic } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

/** Owner logo preview. */
export async function GET() {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const clinic = await requireOwnedClinic(prisma, authz.userId);
    if (!clinic.logoObjectKey) {
      return Response.json(
        { code: "NOT_FOUND", message: "No logo uploaded." },
        { status: 404 },
      );
    }
    const body = await getObjectStore().get(clinic.logoObjectKey);
    const doc = clinic.documents.find((d) => d.objectKey === clinic.logoObjectKey);
    return new Response(new Uint8Array(body), {
      headers: {
        "content-type": doc?.contentType ?? "image/png",
        "cache-control": "private, no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
