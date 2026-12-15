import { connection } from "next/server";
import { prisma } from "@docbook/database";
import type { DoctorDocumentType } from "@docbook/database";
import { toDoctorDto, uploadDoctorDocument } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const TYPES = new Set<DoctorDocumentType>([
  "PROFILE_PHOTO",
  "MEDICAL_REGISTRATION",
  "QUALIFICATION_CERTIFICATE",
  "OTHER",
]);

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const form = await request.formData().catch(() => null);
  if (!form) {
    return Response.json(
      { code: "INVALID_FORM", message: "Expected multipart form data." },
      { status: 400 },
    );
  }

  const type = String(form.get("type") ?? "");
  const file = form.get("file");
  if (!TYPES.has(type as DoctorDocumentType)) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: "Invalid document type." },
      { status: 400 },
    );
  }
  if (!(file instanceof File)) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: "file is required." },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const doctor = await uploadDoctorDocument(prisma, authed.userId, {
      type: type as DoctorDocumentType,
      fileName: file.name || "upload.bin",
      contentType: file.type || "application/octet-stream",
      body: buffer,
    });
    return Response.json(toDoctorDto(doctor), {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
