import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { uploadCmsImage } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

const MAX_BYTES = 10 * 1024 * 1024;

/** Upload an image for CMS pages (rich text editor). Super admins only. */
export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: "file is required." },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  if (file.size > MAX_BYTES) {
    return Response.json(
      { code: "INVALID_FILE_SIZE", message: "Image must be 10MB or smaller." },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const image = await uploadCmsImage(prisma, {
      fileName: file.name || "image",
      body: Buffer.from(await file.arrayBuffer()),
      actorId: authz.userId,
      alt: typeof form?.get("alt") === "string" ? String(form?.get("alt")).slice(0, 200) : undefined,
      folder: typeof form?.get("folder") === "string" ? String(form?.get("folder")) : undefined,
    });
    return Response.json(image, {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
