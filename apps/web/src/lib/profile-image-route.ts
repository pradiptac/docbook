import {
  readProfileImage,
  removeProfileImage,
  setProfileImage,
  type ProfileImageActor,
  type ProfileImageTarget,
} from "@docbook/business-logic";
import { prisma } from "@docbook/database";
import { jsonError } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** Largest upload accepted before image processing (matches the processor). */
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** GET: current image bytes, or 404. Never cached (owner/admin preview). */
export async function profileImageGet(target: ProfileImageTarget) {
  try {
    const image = await readProfileImage(prisma, target);
    if (!image) {
      return Response.json(
        { code: "NOT_FOUND", message: "No image uploaded." },
        { status: 404, headers: noStore },
      );
    }
    return new Response(new Uint8Array(image.body), {
      headers: { "content-type": image.contentType, ...noStore },
    });
  } catch (error) {
    return jsonError(error);
  }
}

/** PUT: multipart `file` replaces the image. */
export async function profileImagePut(
  request: Request,
  target: ProfileImageTarget,
  actor: ProfileImageActor,
) {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: "Attach an image as `file`." },
      { status: 400, headers: noStore },
    );
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return Response.json(
      { code: "INVALID_FILE_SIZE", message: "Image must be 10MB or smaller." },
      { status: 400, headers: noStore },
    );
  }
  try {
    const result = await setProfileImage(prisma, target, actor, {
      fileName: file.name || "image",
      body: Buffer.from(await file.arrayBuffer()),
    });
    return Response.json(
      { ok: true, contentType: result.contentType },
      { headers: noStore },
    );
  } catch (error) {
    return jsonError(error);
  }
}

/** DELETE: remove the image; the profile falls back to initials. */
export async function profileImageDelete(
  target: ProfileImageTarget,
  actor: ProfileImageActor,
) {
  try {
    const result = await removeProfileImage(prisma, target, actor);
    return Response.json(result, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
