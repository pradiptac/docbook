import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { readAccountPhoto, removeAccountPhoto, setAccountPhoto } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** The signed-in person's own photo. */
export async function GET(request: Request) {
  await connection();
  try {
    const authed = await requireSessionUser();
    if (authed instanceof Response) return authed;
    const photo = await readAccountPhoto(prisma, authed.userId);
    if (!photo) return Response.json({ code: "NOT_FOUND", message: "No photo uploaded." }, { status: 404, headers: noStore });
    if ("redirect" in photo) return new Response(null, { status: 302, headers: { location: photo.redirect, ...noStore } });
    // A new photo gets a new ?v=, so a page that names one may keep it.
    const keep = new URL(request.url).searchParams.has("v");
    return new Response(new Uint8Array(photo.body), {
      headers: { "content-type": photo.contentType, "cache-control": keep ? "private, max-age=86400" : "private, no-store", vary: "cookie" },
    });
  } catch (error) {
    return jsonError(error);
  }
}

/** Replace it (multipart `file`; JPG, PNG or WebP up to 10 MB, redrawn before it is kept). */
export async function PUT(request: Request) {
  await connection();
  try {
    const authed = await requireSessionUser();
    if (authed instanceof Response) return authed;
    const file = (await request.formData().catch(() => null))?.get("file");
    if (!(file instanceof File)) {
      return Response.json({ code: "VALIDATION_ERROR", message: "Attach an image as `file`." }, { status: 400, headers: noStore });
    }
    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return Response.json({ code: "INVALID_FILE_SIZE", message: "Image must be 10MB or smaller." }, { status: 400, headers: noStore });
    }
    return Response.json(await setAccountPhoto(prisma, authed.userId, Buffer.from(await file.arrayBuffer())), { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Remove it; the account shows initials again. */
export async function DELETE() {
  await connection();
  try {
    const authed = await requireSessionUser();
    if (authed instanceof Response) return authed;
    return Response.json(await removeAccountPhoto(prisma, authed.userId), { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
