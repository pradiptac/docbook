import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getDoctorSignature,
  removeDoctorSignature,
  saveDoctorSignature,
} from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

const NO_STORE = { "cache-control": "private, no-store" };

/** The signed-in doctor's signature image, as printed on prescriptions. */
export async function GET() {
  await connection();
  const authz = await requireSessionUser(["DOCTOR"]);
  if (authz instanceof Response) return authz;
  try {
    const body = await getDoctorSignature(prisma, authz.userId);
    if (!body)
      return Response.json(
        { code: "NOT_FOUND", message: "No signature yet." },
        { status: 404, headers: NO_STORE },
      );
    return new Response(new Uint8Array(body), {
      headers: { "content-type": "image/png", ...NO_STORE },
    });
  } catch (error) {
    return jsonError(error);
  }
}

/** Upload or replace the signature (multipart `file`, PNG or JPG). */
export async function PUT(request: Request) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR"]);
  if (authz instanceof Response) return authz;
  try {
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!file || typeof file === "string") {
      return Response.json(
        {
          code: "VALIDATION_ERROR",
          message: "Choose an image of your signature.",
        },
        { status: 400 },
      );
    }
    const saved = await saveDoctorSignature(
      prisma,
      authz.userId,
      Buffer.from(await file.arrayBuffer()),
    );
    return Response.json(
      { ok: true, width: saved.width, height: saved.height },
      { headers: NO_STORE },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  return PUT(request);
}

export async function DELETE() {
  await connection();
  const authz = await requireSessionUser(["DOCTOR"]);
  if (authz instanceof Response) return authz;
  try {
    return Response.json(await removeDoctorSignature(prisma, authz.userId), {
      headers: NO_STORE,
    });
  } catch (error) {
    return jsonError(error);
  }
}
