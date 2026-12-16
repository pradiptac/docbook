import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getDoctorByUserId, getObjectStore } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ documentId: string }> };

/** Owner-only private document download. Never expose via public routes. */
export async function GET(_request: Request, context: Ctx) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const { documentId } = await context.params;
  const doctor = await getDoctorByUserId(prisma, authed.userId);
  if (!doctor) {
    return Response.json(
      { code: "DOCTOR_NOT_FOUND", message: "Doctor profile not found." },
      { status: 404 },
    );
  }

  const doc = doctor.documents.find((d) => d.id === documentId);
  if (!doc) {
    return Response.json(
      { code: "NOT_FOUND", message: "Document not found." },
      { status: 404 },
    );
  }

  try {
    const body = await getObjectStore().get(doc.objectKey);
    return new Response(new Uint8Array(body), {
      headers: {
        "content-type": doc.contentType,
        "content-disposition": `attachment; filename="${doc.fileName}"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
