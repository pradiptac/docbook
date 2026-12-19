import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getObjectStore, requireOwnedClinic } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { profileImageDelete, profileImagePut } from "@/lib/profile-image-route";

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

async function ownClinicTarget() {
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const clinic = await requireOwnedClinic(prisma, authz.userId);
  return {
    target: { kind: "clinic_logo" as const, clinicId: clinic.id },
    actor: { userId: authz.userId, isAdmin: false },
  };
}

/** Replace the owned clinic's logo (multipart `file`). */
export async function PUT(request: Request) {
  await connection();
  try {
    const own = await ownClinicTarget();
    if (own instanceof Response) return own;
    return profileImagePut(request, own.target, own.actor);
  } catch (error) {
    return jsonError(error);
  }
}

/** Remove the owned clinic's logo. */
export async function DELETE() {
  await connection();
  try {
    const own = await ownClinicTarget();
    if (own instanceof Response) return own;
    return profileImageDelete(own.target, own.actor);
  } catch (error) {
    return jsonError(error);
  }
}
