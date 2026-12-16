import { connection } from "next/server";
import { prisma } from "@docbook/database";
import type { ClinicDocumentType } from "@docbook/database";
import { toClinicDto, uploadClinicDocument } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const TYPES = new Set<ClinicDocumentType>([
  "LOGO",
  "GST_CERTIFICATE",
  "TRADE_LICENSE",
  "CLINIC_PHOTO",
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
  if (!TYPES.has(type as ClinicDocumentType)) {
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
    const clinic = await uploadClinicDocument(prisma, authed.userId, {
      type: type as ClinicDocumentType,
      fileName: file.name || "upload.bin",
      contentType: file.type || "application/octet-stream",
      body: buffer,
    });
    return Response.json(toClinicDto(clinic), {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
