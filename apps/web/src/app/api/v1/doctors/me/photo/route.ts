import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getDoctorByUserId, getObjectStore } from "@docbook/business-logic";
import { jsonError, requireAuthedUser, requireSessionUser } from "@/lib/api-auth";
import { profileImageDelete, profileImagePut } from "@/lib/profile-image-route";

/** Owner photo preview. Public approved photo can be added later via CDN. */
export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const doctor = await getDoctorByUserId(prisma, authed.userId);
  if (!doctor?.photoObjectKey) {
    return Response.json(
      { code: "NOT_FOUND", message: "No photo uploaded." },
      { status: 404 },
    );
  }

  const body = await getObjectStore().get(doctor.photoObjectKey);
  const doc = doctor.documents.find((d) => d.objectKey === doctor.photoObjectKey);
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": doc?.contentType ?? "image/jpeg",
      "cache-control": "private, no-store",
    },
  });
}

async function ownDoctorTarget() {
  const authz = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const doctor = await getDoctorByUserId(prisma, authz.userId);
  if (!doctor) {
    return Response.json(
      { code: "DOCTOR_NOT_FOUND", message: "Start doctor onboarding first." },
      { status: 404 },
    );
  }
  return {
    target: { kind: "doctor_photo" as const, doctorProfileId: doctor.id },
    actor: { userId: authz.userId, isAdmin: false },
  };
}

/** Replace the signed-in doctor's profile photo (multipart `file`). */
export async function PUT(request: Request) {
  await connection();
  try {
    const own = await ownDoctorTarget();
    if (own instanceof Response) return own;
    return profileImagePut(request, own.target, own.actor);
  } catch (error) {
    return jsonError(error);
  }
}

/** Remove the signed-in doctor's profile photo. */
export async function DELETE() {
  await connection();
  try {
    const own = await ownDoctorTarget();
    if (own instanceof Response) return own;
    return profileImageDelete(own.target, own.actor);
  } catch (error) {
    return jsonError(error);
  }
}
