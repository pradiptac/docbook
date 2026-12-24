import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { processImageUpload } from "../storage/images";
import { getObjectStore } from "../storage/object-store";

async function ownDoctor(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: { id: true, signatureObjectKey: true },
  });
  if (!d)
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  return d;
}

/**
 * Save the doctor's signature image (PNG, trimmed). The old file is kept,
 * because prescriptions already signed still print with it.
 */
export async function saveDoctorSignature(
  db: PrismaClient,
  userId: string,
  file: Buffer,
) {
  const d = await ownDoctor(db, userId);
  const img = await processImageUpload(file, {
    maxEdge: 900,
    forceFormat: "image/png",
  });
  const stored = await getObjectStore().put({
    folder: `signatures/${d.id}`,
    fileName: `signature-${Date.now()}.png`,
    contentType: "image/png",
    body: img.body,
  });
  await db.doctorProfile.update({
    where: { id: d.id },
    data: { signatureObjectKey: stored.objectKey },
  });
  return { objectKey: stored.objectKey, width: img.width, height: img.height };
}

export async function removeDoctorSignature(db: PrismaClient, userId: string) {
  const d = await ownDoctor(db, userId);
  await db.doctorProfile.update({
    where: { id: d.id },
    data: { signatureObjectKey: null },
  });
  return { ok: true as const };
}

export async function getDoctorSignature(
  db: PrismaClient,
  userId: string,
): Promise<Buffer | null> {
  const d = await ownDoctor(db, userId);
  if (!d.signatureObjectKey) return null;
  return getObjectStore()
    .get(d.signatureObjectKey)
    .catch(() => null);
}

/** Read an image for the PDF; a missing file prints without it. */
export async function readObjectOrNull(
  objectKey: string | null | undefined,
): Promise<Buffer | null> {
  if (!objectKey) return null;
  return getObjectStore()
    .get(objectKey)
    .catch(() => null);
}
