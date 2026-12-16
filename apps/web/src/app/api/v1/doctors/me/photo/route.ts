import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getDoctorByUserId, getObjectStore } from "@docbook/business-logic";
import { requireAuthedUser } from "@/lib/api-auth";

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
