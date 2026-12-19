import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { processImageUpload } from "../storage/images";
import { getObjectStore } from "../storage/object-store";
import { recordCmsMedia } from "./page-builder-extras";

/** Every CMS image lives directly in this folder; reads are confined to it. */
export const CMS_IMAGE_FOLDER = "cms/images";
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/;

export type CmsImage = {
  id: string;
  objectKey: string;
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
};

export function cmsImageUrl(objectKey: string): string {
  const name = objectKey.slice(CMS_IMAGE_FOLDER.length + 1);
  return `/api/v1/cms/images/${encodeURIComponent(name)}`;
}

/** Re-encode (WebP, ≤2000px, metadata stripped) and store an image for CMS pages. */
export async function uploadCmsImage(
  db: PrismaClient,
  input: { fileName: string; body: Buffer; actorId: string; alt?: string; folder?: string },
): Promise<CmsImage> {
  const processed = await processImageUpload(input.body, {
    maxEdge: 2000,
    forceFormat: "image/webp",
  });
  const base =
    input.fileName
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "image";
  const stored = await getObjectStore().put({
    folder: CMS_IMAGE_FOLDER,
    fileName: `${base}.webp`,
    contentType: processed.contentType,
    body: processed.body,
  });
  await db.auditLog.create({
    data: {
      actorId: input.actorId,
      action: "cms.image_uploaded",
      entityType: "cms_image",
      entityId: stored.objectKey,
      metadata: {
        width: processed.width,
        height: processed.height,
        sizeBytes: stored.sizeBytes,
      },
    },
  });
  const media = await recordCmsMedia(db, {
    objectKey: stored.objectKey,
    url: cmsImageUrl(stored.objectKey),
    fileName: input.fileName,
    width: processed.width,
    height: processed.height,
    sizeBytes: stored.sizeBytes,
    alt: input.alt,
    folder: input.folder,
    actorId: input.actorId,
  });
  return {
    id: media.id,
    objectKey: stored.objectKey,
    url: cmsImageUrl(stored.objectKey),
    width: processed.width,
    height: processed.height,
    sizeBytes: stored.sizeBytes,
  };
}

/** Read a CMS image by its file name; anything outside the CMS folder is refused. */
export async function readCmsImage(
  name: string,
): Promise<{ body: Buffer; contentType: string; objectKey: string } | null> {
  if (!NAME_RE.test(name) || name.includes("..")) {
    throw new AuthorizationError("NOT_FOUND", "Image not found.", 404);
  }
  const objectKey = `${CMS_IMAGE_FOLDER}/${name}`;
  try {
    const body = await getObjectStore().get(objectKey);
    const contentType = name.endsWith(".png")
      ? "image/png"
      : name.endsWith(".jpg") || name.endsWith(".jpeg")
        ? "image/jpeg"
        : "image/webp";
    return { body, contentType, objectKey };
  } catch {
    return null;
  }
}
